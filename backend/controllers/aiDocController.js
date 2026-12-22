import { generateWithFallback } from '../config/gemini.js';
import { handleSupabaseError } from '../middleware/authMiddleware.js';

const BUCKET_NAME = 'academic-files';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CHUNK_CHAR_SIZE = 1200;
const CHUNK_OVERLAP = 180;

const MODE_PROMPTS = {
  qa: (q) => `Answer the student's question STRICTLY using ONLY the retrieved document excerpts below.
Cite the exact page reference(s) like [Page 3] whenever present in the excerpt header.
If the excerpts do NOT contain the answer, clearly reply: "I could not find this answer in the uploaded document." Never invent facts or citations.

Student question: ${q}`,
  summary: () => `Generate a clear chapter-by-chapter or section-by-section summary strictly from the document excerpts below. Include [Page X] references where available.`,
  mcq: () => `Generate 5 multiple-choice questions (MCQs) with options A-D, correct answer, [Page X] reference, and short explanation STRICTLY from the document excerpts below.`,
  short_answer: () => `Generate 5 short-answer exam questions with concise model answers and [Page X] references grounded STRICTLY in the document excerpts below.`,
  explain: (q) => `Explain "${q || 'the main concepts in this document'}" in simple, beginner-friendly English using ONLY facts and definitions present in the excerpts below. Cite [Page X]. If absent, state clearly that it is not covered.`,
  revision_notes: () => `Create structured exam revision notes (key definitions, formulas, bullet takeaways) grounded STRICTLY in the document excerpts below, with [Page X] references.`
};

/**
 * Extract page-aware text segments from PDF or plain text buffer.
 */
async function extractPagesFromBuffer(buffer, fileType, mimeType) {
  if (fileType === 'text' || mimeType?.startsWith('text/')) {
    return [{ page: 1, text: buffer.toString('utf-8').slice(0, 120000) }];
  }

  if (fileType === 'pdf' || mimeType === 'application/pdf') {
    const mod = await import('pdf-parse');
    if (mod.PDFParse) {
      const parser = new mod.PDFParse({ data: buffer });
      try {
        const result = await parser.getText();
        if (Array.isArray(result?.pages) && result.pages.length > 0) {
          return result.pages
            .map((p, idx) => ({ page: p.num || idx + 1, text: String(p.text || '').trim() }))
            .filter((p) => p.text.length > 0);
        }
        const raw = String(result?.text || '').trim();
        return raw ? [{ page: 1, text: raw }] : [];
      } finally {
        if (typeof parser.destroy === 'function') {
          await parser.destroy().catch(() => {});
        }
      }
    }
    if (typeof mod.default === 'function') {
      const parsed = await mod.default(buffer);
      const raw = String(parsed?.text || '').trim();
      if (!raw) return [];
      // Split by form feed if present to preserve page numbers
      const splitPages = raw.split(/\f+/);
      return splitPages
        .map((t, idx) => ({ page: idx + 1, text: t.trim() }))
        .filter((p) => p.text.length > 0);
    }
  }
  return [];
}

/**
 * Chunk page-aware text into overlapping windows for reliable retrieval (RAG).
 */
function buildChunks(pages) {
  const chunks = [];
  let idx = 0;
  for (const p of pages) {
    const txt = p.text.replace(/\s+/g, ' ').trim();
    if (!txt) continue;
    let start = 0;
    while (start < txt.length && idx < 250) {
      const end = Math.min(txt.length, start + CHUNK_CHAR_SIZE);
      const piece = txt.slice(start, end).trim();
      if (piece.length > 20) {
        chunks.push({ chunk_index: idx++, page_number: p.page, content: piece });
      }
      if (end >= txt.length) break;
      start = end - CHUNK_OVERLAP;
    }
  }
  return chunks;
}

/**
 * Score chunks against query terms using keyword density + exact phrase boost.
 */
function rankChunks(chunks, query, limit = 6) {
  const qLower = (query || '').toLowerCase();
  const stop = new Set(['what', 'when', 'where', 'which', 'about', 'there', 'their', 'from', 'with', 'this', 'that', 'have', 'does', 'explain', 'give', 'please', 'tell', 'document', 'notes', 'page']);
  const terms = [...new Set(qLower.split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !stop.has(w)))];

  if (terms.length === 0) {
    return chunks.slice(0, limit);
  }

  return [...chunks]
    .map((c) => {
      const hay = c.content.toLowerCase();
      let score = 0;
      for (const term of terms) {
        const matches = hay.split(term).length - 1;
        if (matches > 0) score += 2 + Math.min(matches, 5);
      }
      if (qLower.length > 8 && hay.includes(qLower)) score += 8;
      return { ...c, _score: score };
    })
    .filter((c) => c._score > 0)
    .sort((a, b) => b._score - a._score)
    .slice(0, limit);
}

/**
 * Ensure chunks exist in document_chunks (lazy-indexed on first use).
 */
async function ensureChunksIndexed(supabaseClient, fileRow) {
  const { data: existing } = await supabaseClient
    .from('document_chunks')
    .select('chunk_index, page_number, content')
    .eq('file_id', fileRow.id)
    .order('chunk_index', { ascending: true });

  if (Array.isArray(existing) && existing.length > 0) {
    return existing;
  }

  // Download from private storage (Storage RLS enforces access)
  const { data: blob, error: dlErr } = await supabaseClient.storage
    .from(BUCKET_NAME)
    .download(fileRow.storage_path);
  if (dlErr || !blob) {
    throw dlErr || new Error('Could not download file from storage');
  }

  const buffer = Buffer.from(await blob.arrayBuffer());
  const pages = await extractPagesFromBuffer(buffer, fileRow.file_type, fileRow.mime_type);
  const chunks = buildChunks(pages);

  if (chunks.length === 0) {
    await supabaseClient
      .from('academic_files')
      .update({ processing_status: 'no_text', chunk_count: 0, page_count: pages.length })
      .eq('id', fileRow.id);
    return [];
  }

  // Best-effort store chunks in Postgres (works even before migration 003 via memory fallback!)
  const insertRows = chunks.map((c) => ({ file_id: fileRow.id, ...c }));
  const { error: insErr } = await supabaseClient.from('document_chunks').insert(insertRows);
  if (!insErr) {
    await supabaseClient
      .from('academic_files')
      .update({ processing_status: 'ready', chunk_count: chunks.length, page_count: pages.length })
      .eq('id', fileRow.id);
  }
  return chunks;
}

export const getAccessibleDocFiles = async (req, res) => {
  try {
    const { data, error } = await req.supabase
      .from('academic_files')
      .select(`
        id, owner_id, title, category, subject, file_name, file_type, mime_type,
        file_size_bytes, visibility, created_at,
        owner:profiles!academic_files_owner_id_fkey (id, name)
      `)
      .in('file_type', ['pdf', 'text'])
      .order('created_at', { ascending: false });

    if (error) return handleSupabaseError(res, error, 'Failed to fetch accessible documents');
    return res.json({ success: true, data: data || [] });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const getDocQaHistory = async (req, res) => {
  try {
    const { fileId } = req.params;
    if (!UUID_REGEX.test(fileId)) return res.status(400).json({ success: false, message: 'Invalid file ID.' });

    const { data, error } = await req.supabase
      .from('document_qa_history')
      .select('*')
      .eq('file_id', fileId)
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false })
      .limit(30);

    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, data: data || [] });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const analyzeDocument = async (req, res) => {
  try {
    const { fileId } = req.params;
    const { mode = 'qa', question = '' } = req.body || {};

    if (!UUID_REGEX.test(fileId)) {
      return res.status(400).json({ success: false, message: 'Invalid file ID.' });
    }
    if (!MODE_PROMPTS[mode]) {
      return res.status(400).json({ success: false, message: 'Invalid analysis mode.' });
    }
    if ((mode === 'qa' || mode === 'explain') && !question.trim()) {
      return res.status(400).json({ success: false, message: 'Please enter a question or topic.' });
    }

    // 1. Verify RLS access to the document
    const { data: fileRow, error: fileErr } = await req.supabase
      .from('academic_files')
      .select('id, title, file_name, storage_path, file_type, mime_type')
      .eq('id', fileId)
      .maybeSingle();

    if (fileErr) return handleSupabaseError(res, fileErr);
    if (!fileRow) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to access this document.'
      });
    }

    // 2. Retrieve / index chunks (RAG pipeline)
    const allChunks = await ensureChunksIndexed(req.supabase, fileRow);
    if (allChunks.length === 0) {
      return res.status(422).json({
        success: false,
        message: 'No selectable text could be extracted from this file. Scanned image-only PDFs require OCR before Q&A.'
      });
    }

    // 3. Select relevant excerpts with page citations
    const retrieved =
      mode === 'qa' || mode === 'explain'
        ? rankChunks(allChunks, question, 6)
        : allChunks.slice(0, 10);

    if ((mode === 'qa' || mode === 'explain') && retrieved.length === 0) {
      const notFoundText = 'I could not find this answer in the uploaded document.';
      const { data: saved } = await req.supabase
        .from('document_qa_history')
        .insert({
          user_id: req.user.id,
          file_id: fileRow.id,
          mode,
          prompt: question.trim(),
          response: notFoundText,
          grounded: false
        })
        .select('*')
        .maybeSingle();

      return res.json({
        success: true,
        data: {
          id: saved?.id,
          file_id: fileRow.id,
          mode,
          prompt: question.trim(),
          response: notFoundText,
          grounded: false,
          citations: [],
          created_at: saved?.created_at || new Date().toISOString()
        }
      });
    }

    const contextBlock = retrieved
      .map((c) => `[Page ${c.page_number || 1}, Chunk #${c.chunk_index + 1}]\n${c.content}`)
      .join('\n\n---\n\n');

    const citations = [...new Set(retrieved.map((c) => c.page_number || 1))]
      .sort((a, b) => a - b)
      .map((page) => ({ page, file: fileRow.title }));

    const { text: answer, modelUsed } = await generateWithFallback({
      systemInstruction: `You are StudyHub AI Document Assistant executing Retrieval-Augmented Generation (RAG).
Rules:
1. Answer STRICTLY using the retrieved document excerpts.
2. Include exact [Page X] references matching the excerpt headers — NEVER invent page numbers.
3. If the answer is absent from the excerpts, reply EXACTLY: "I could not find this answer in the uploaded document."`,
      prompt: `${MODE_PROMPTS[mode](question.trim())}\n\n--- RETRIEVED EXCERPTS FROM "${fileRow.title}" ---\n${contextBlock}\n--- END EXCERPTS ---`,
      temperature: 0.2
    });

    const grounded = !answer.toLowerCase().includes('could not find this answer in the uploaded document');

    const { data: saved } = await req.supabase
      .from('document_qa_history')
      .insert({
        user_id: req.user.id,
        file_id: fileRow.id,
        mode,
        prompt: question.trim() || `Generate ${mode.replace('_', ' ')}`,
        response: answer,
        grounded
      })
      .select('*')
      .maybeSingle();

    return res.json({
      success: true,
      data: {
        id: saved?.id,
        file_id: fileRow.id,
        mode,
        prompt: question.trim() || `Generate ${mode.replace('_', ' ')}`,
        response: answer,
        grounded,
        modelUsed,
        citations: grounded ? citations : [],
        created_at: saved?.created_at || new Date().toISOString()
      }
    });
  } catch (err) {
    if (err?.code?.startsWith('AI_')) {
      return res.status(err.status || 502).json({ success: false, code: err.code, message: err.message });
    }
    return handleSupabaseError(res, err, 'Failed to analyze document');
  }
};

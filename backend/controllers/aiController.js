import { generateWithFallback, PRIMARY_MODEL } from '../config/gemini.js';
import { handleSupabaseError } from '../middleware/authMiddleware.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NON_EDUCATIONAL_PATTERNS = [
  /\b(movie|film|web series|netflix|song|lyrics|celebrity|bollywood|hollywood|cricket score|ipl score)\b/i,
  /\b(recipe|cook|restaurant|vacation|horoscope|zodiac|gossip|scandal)\b/i,
  /\b(dating|girlfriend|boyfriend|breakup|crypto tip|stock tip|betting)\b/i
];

const EDUCATIONAL_OVERRIDE = [
  'dsa', 'algorithm', 'code', 'python', 'java', 'c++', 'javascript', 'react', 'sql',
  'dbms', 'os', 'network', 'math', 'physics', 'chemistry', 'biology', 'exam', 'study',
  'note', 'summary', 'quiz', 'flashcard', 'resume', 'interview', 'research', 'thesis',
  'explain', 'define', 'formula', 'theorem', 'project', 'assignment', 'syllabus', 'roadmap'
];

function isEducationalQuery(prompt) {
  const lower = prompt.toLowerCase();
  if (EDUCATIONAL_OVERRIDE.some((kw) => lower.includes(kw))) return true;
  if (NON_EDUCATIONAL_PATTERNS.some((re) => re.test(lower))) return false;
  return true;
}

const TUTOR_SYSTEM_INSTRUCTION = `You are StudyHub AI, a rigorous, accurate, and student-friendly academic tutor.

Core Accuracy & Integrity Rules:
1. Directly answer the student's ACTUAL question first — do not pad with generic study tips.
2. Explain difficult concepts in clear, simple English when asked, using concrete examples or analogies.
3. For programming questions, provide correct, clean, runnable code blocks with time/space complexity when relevant.
4. Clearly separate verified facts from assumptions or general advice.
5. NEVER invent facts, statistics, formulas, URLs, or academic citations. If you do not know or are uncertain, state that honestly.
6. If document context is provided, treat it as the PRIMARY source. Clearly say when information is not in the provided document.
7. Format responses cleanly with Markdown headings, bullet lists, tables, and fenced code blocks.`;

function getTaskSystemPrompt(mode = 'qa') {
  switch (mode) {
    case 'explain_simple':
      return `${TUTOR_SYSTEM_INSTRUCTION}\n\nTask Mode: Explain in very simple, beginner-friendly English with one real-world analogy and one short example.`;
    case 'mcqs':
      return `${TUTOR_SYSTEM_INSTRUCTION}\n\nTask Mode: Generate clear multiple-choice questions with options A–D, mark the correct answer, and explain WHY it is right.`;
    case 'flashcards':
      return `${TUTOR_SYSTEM_INSTRUCTION}\n\nTask Mode: Generate crisp Front/Back study flashcards suitable for active recall.`;
    case 'revision_notes':
      return `${TUTOR_SYSTEM_INSTRUCTION}\n\nTask Mode: Produce structured, high-yield exam revision notes (definitions, key formulas, comparison table if helpful, and common mistakes).`;
    case 'programming':
      return `${TUTOR_SYSTEM_INSTRUCTION}\n\nTask Mode: Provide step-by-step logic, clean code, edge cases, and Big-O time/space complexity.`;
    default:
      return TUTOR_SYSTEM_INSTRUCTION;
  }
}

// ─── AI Chat (Authenticated, rate-limited, optionally saved to conversation) ─
export const chatWithGemini = async (req, res) => {
  try {
    const { prompt, category, mode = 'qa', history = [], documentContext = '', conversationId } = req.body || {};

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ success: false, message: 'Prompt cannot be empty.' });
    }
    const trimmedPrompt = prompt.trim().slice(0, 6000);

    if (!isEducationalQuery(trimmedPrompt)) {
      return res.json({
        success: true,
        restricted: true,
        data: {
          prompt: trimmedPrompt,
          response:
            "I'm **StudyHub AI**, focused strictly on academics and career preparation (DSA, Programming, Science, Math, Exam Prep, Notes, Research, and Documents). Please ask a study-related question!",
          category: 'Restricted',
          grounded: true,
          modelUsed: 'guardrail',
          createdAt: new Date().toISOString()
        }
      });
    }

    const finalPrompt = documentContext?.trim()
      ? `--- ATTACHED DOCUMENT CONTEXT ---\n${documentContext.trim().slice(0, 14000)}\n--- END DOCUMENT CONTEXT ---\n\nAnswer strictly using the context above when relevant. If something is missing from the context, explicitly state it.\n\nStudent Question: ${trimmedPrompt}`
      : trimmedPrompt;

    const { text, modelUsed } = await generateWithFallback({
      prompt: finalPrompt,
      systemInstruction: getTaskSystemPrompt(mode),
      history
    });

    // Save into Supabase conversation if conversationId provided
    if (conversationId && UUID_REGEX.test(conversationId)) {
      const { error: msgErr } = await req.supabase.from('messages').insert([
        {
          conversation_id: conversationId,
          user_id: req.user.id,
          role: 'user',
          content: trimmedPrompt
        },
        {
          conversation_id: conversationId,
          user_id: req.user.id,
          role: 'assistant',
          content: text,
          model_used: modelUsed,
          grounded: documentContext?.trim()
            ? !text.toLowerCase().includes('not found in the') && !text.toLowerCase().includes('could not find')
            : null
        }
      ]);
      if (!msgErr) {
        await req.supabase
          .from('conversations')
          .update({ updated_at: new Date().toISOString() })
          .eq('id', conversationId)
          .eq('user_id', req.user.id);
      }
    }

    return res.json({
      success: true,
      data: {
        id: 'ai-' + Date.now(),
        prompt: trimmedPrompt,
        response: text,
        category: category || 'Study Q&A',
        modelUsed,
        createdAt: new Date().toISOString()
      }
    });
  } catch (error) {
    return res.status(error?.status || 500).json({
      success: false,
      code: error?.code || 'AI_ERROR',
      message: error?.message || 'Failed to generate AI response.'
    });
  }
};

// ─── Summarize Document ──────────────────────────────────────────────────────
export const summarizeDocument = async (req, res) => {
  try {
    const { text, title } = req.body || {};
    if (!text?.trim() && !title?.trim()) {
      return res.status(400).json({ success: false, message: 'Please provide document text or title.' });
    }
    const content = (text || '').trim().slice(0, 18000);
    if (content.length < 30) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient document text to summarize accurately. Provide more content instead of only a title.'
      });
    }

    const { text: summary, modelUsed } = await generateWithFallback({
      systemInstruction: `${TUTOR_SYSTEM_INSTRUCTION}\n\nSummarize strictly from the provided text. Do NOT add facts that are absent from the document.`,
      prompt: `Title: ${title || 'Academic Document'}\n\nContent:\n${content}\n\nProvide:\n### Executive Summary\n(2-3 accurate sentences)\n\n### Key Concepts & Definitions\n(bullet points strictly from text)\n\n### Important Formulas / Takeaways\n(only if present in text)\n\n### 3 Practice Questions\n(answerable directly from the text)`
    });

    return res.json({ success: true, summary, modelUsed });
  } catch (error) {
    return res.status(error?.status || 500).json({
      success: false,
      code: error?.code || 'AI_ERROR',
      message: error?.message || 'Error generating document summary.'
    });
  }
};

// ─── Generate Research Insights ──────────────────────────────────────────────
export const generateInsights = async (req, res) => {
  try {
    const topic = (req.body?.topic || '').trim();
    if (!topic) {
      return res.status(400).json({ success: false, message: 'Please provide a research topic.' });
    }

    const { text: insights, modelUsed } = await generateWithFallback({
      systemInstruction: `${TUTOR_SYSTEM_INSTRUCTION}\n\nProvide structured academic research guidance. Do NOT fabricate specific paper DOIs, authors, or statistics unless you are certain of landmark works.`,
      prompt: `Research topic: "${topic}"\n\nCover:\n1. Current Open Questions & Research Gaps\n2. Recommended Study Methodology\n3. Core Subtopics & Search Keywords (for Google Scholar / IEEE / arXiv)\n4. Practical Next Steps for a Student`
    });

    return res.json({ success: true, insights, modelUsed });
  } catch (error) {
    return res.status(error?.status || 500).json({
      success: false,
      code: error?.code || 'AI_ERROR',
      message: error?.message || 'Error generating research insights.'
    });
  }
};

// ─── Conversation Management (Supabase PostgreSQL, strictly per-user) ────────
export const listConversations = async (req, res) => {
  try {
    const { data, error } = await req.supabase
      .from('conversations')
      .select('id, title, category, file_id, created_at, updated_at')
      .eq('user_id', req.user.id)
      .order('updated_at', { ascending: false })
      .limit(50);
    if (error) return handleSupabaseError(res, error, 'Failed to load conversations');
    return res.json({ success: true, data: data || [] });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const createConversation = async (req, res) => {
  try {
    const title = String(req.body?.title || 'New Conversation').trim().slice(0, 180) || 'New Conversation';
    const category = String(req.body?.category || 'Study Q&A').trim().slice(0, 60);
    const { data, error } = await req.supabase
      .from('conversations')
      .insert({ user_id: req.user.id, title, category })
      .select('*')
      .single();
    if (error) return handleSupabaseError(res, error, 'Failed to create conversation');
    return res.status(201).json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const renameConversation = async (req, res) => {
  try {
    const { id } = req.params;
    const title = String(req.body?.title || '').trim().slice(0, 180);
    if (!UUID_REGEX.test(id) || !title) {
      return res.status(400).json({ success: false, message: 'Valid conversation ID and title are required.' });
    }
    const { data, error } = await req.supabase
      .from('conversations')
      .update({ title })
      .eq('id', id)
      .eq('user_id', req.user.id)
      .select('*')
      .single();
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const deleteConversation = async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) return res.status(400).json({ success: false, message: 'Invalid conversation ID.' });
    const { error } = await req.supabase
      .from('conversations')
      .delete()
      .eq('id', id)
      .eq('user_id', req.user.id);
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, message: 'Conversation deleted.' });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const getConversationMessages = async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) return res.status(400).json({ success: false, message: 'Invalid conversation ID.' });
    const { data, error } = await req.supabase
      .from('messages')
      .select('id, role, content, citations, grounded, model_used, created_at')
      .eq('conversation_id', id)
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: true });
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, data: data || [] });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const clearConversationMessages = async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) return res.status(400).json({ success: false, message: 'Invalid conversation ID.' });
    const { error } = await req.supabase
      .from('messages')
      .delete()
      .eq('conversation_id', id)
      .eq('user_id', req.user.id);
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, message: 'Chat cleared.' });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const getAiStatus = (req, res) => {
  res.json({
    success: true,
    model: PRIMARY_MODEL,
    provider: 'Google Gemini'
  });
};

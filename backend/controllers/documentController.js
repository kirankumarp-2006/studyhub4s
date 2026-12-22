import crypto from 'crypto';
import { handleSupabaseError, ensureProfileExists } from '../middleware/authMiddleware.js';
import { sanitizeFileName, inferFileType, resolveCanonicalMimeType } from '../middleware/uploadMiddleware.js';

const BUCKET_NAME = 'academic-files';

export const getDocuments = async (req, res) => {
  try {
    const { data, error } = await req.supabase
      .from('academic_files')
      .select('id, owner_id, title, description, category, subject, file_name, file_type, mime_type, file_size_bytes, visibility, is_favorite, created_at')
      .eq('owner_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) return handleSupabaseError(res, error, 'Error fetching documents');

    const mapped = (data || []).map((f) => ({
      ...f,
      fileType: f.file_type,
      fileSize: f.file_size_bytes ? (f.file_size_bytes / (1024 * 1024)).toFixed(2) + ' MB' : '0 MB',
      summary: f.description || '',
      createdAt: f.created_at
    }));
    return res.json({ success: true, count: mapped.length, data: mapped });
  } catch (error) {
    return handleSupabaseError(res, error, 'Error fetching documents');
  }
};

export const uploadDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please attach a document file to upload.' });
    }

    const userId = req.user.id;
    const fileId = crypto.randomUUID();
    const safeName = sanitizeFileName(req.file.originalname);
    const storagePath = `${userId}/${fileId}/${safeName}`;
    const mimeType = resolveCanonicalMimeType(req.file.originalname, req.file.mimetype);
    const fileType = inferFileType(req.file.originalname, mimeType);
    const title = (req.body.title || req.file.originalname || 'Uploaded Document').trim().slice(0, 255);
    const summary = (req.body.summary || 'Academic document uploaded securely.').trim().slice(0, 1000);

    await ensureProfileExists(req);

    const { error: uploadErr } = await req.supabase.storage
      .from(BUCKET_NAME)
      .upload(storagePath, req.file.buffer, { contentType: mimeType, upsert: false });

    if (uploadErr) return handleSupabaseError(res, uploadErr, 'Failed to upload document binary');

    const { data, error } = await req.supabase
      .from('academic_files')
      .insert({
        id: fileId,
        owner_id: userId,
        title,
        description: summary,
        category: req.body.category || 'Research',
        subject: req.body.subject || 'General',
        file_name: req.file.originalname,
        storage_path: storagePath,
        mime_type: mimeType,
        file_type: fileType,
        file_size_bytes: req.file.size,
        visibility: 'private'
      })
      .select('*')
      .single();

    if (error) {
      await req.supabase.storage.from(BUCKET_NAME).remove([storagePath]);
      return handleSupabaseError(res, error, 'Error saving document metadata');
    }

    return res.status(201).json({
      success: true,
      message: 'Document uploaded securely!',
      data: {
        ...data,
        fileType: data.file_type,
        fileSize: (req.file.size / (1024 * 1024)).toFixed(2) + ' MB',
        summary: data.description,
        createdAt: data.created_at
      }
    });
  } catch (error) {
    return handleSupabaseError(res, error, 'Error uploading document');
  }
};

import crypto from 'crypto';
import { handleSupabaseError, ensureProfileExists } from '../middleware/authMiddleware.js';
import { sanitizeFileName, resolveCanonicalMimeType } from '../middleware/uploadMiddleware.js';

const BUCKET_NAME = 'academic-files';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const getImages = async (req, res) => {
  try {
    const userId = req.user.id;
    const { category, favorites } = req.query;

    let query = req.supabase
      .from('academic_files')
      .select('id, owner_id, title, description, category, subject, file_name, storage_path, mime_type, file_size_bytes, is_favorite, created_at')
      .eq('owner_id', userId)
      .eq('file_type', 'image')
      .order('created_at', { ascending: false });

    if (category && category !== 'All') {
      query = query.eq('category', category);
    }
    if (favorites === 'true') {
      query = query.eq('is_favorite', true);
    }

    const { data, error } = await query;
    if (error) return handleSupabaseError(res, error, 'Failed to fetch gallery images');

    // Generate short-lived signed URLs for private images (never permanent public URLs)
    const enriched = await Promise.all(
      (data || []).map(async (img) => {
        let signedUrl = '';
        if (img.storage_path) {
          const { data: s } = await req.supabase.storage
            .from(BUCKET_NAME)
            .createSignedUrl(img.storage_path, 300);
          signedUrl = s?.signedUrl || '';
        }
        return {
          id: img.id,
          title: img.title,
          category: img.category,
          subject: img.subject,
          url: signedUrl,
          ocrText: img.subject || '',
          aiAnalysis: img.description || '',
          fileSize: img.file_size_bytes ? (img.file_size_bytes / (1024 * 1024)).toFixed(2) + ' MB' : '',
          isFavorite: Boolean(img.is_favorite),
          createdAt: img.created_at
        };
      })
    );

    return res.json({ success: true, count: enriched.length, data: enriched });
  } catch (error) {
    return handleSupabaseError(res, error, 'Server error fetching images');
  }
};

export const uploadImage = async (req, res) => {
  try {
    const userId = req.user.id;
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please select an image file to upload.' });
    }

    const title = (req.body.title || req.file.originalname || 'Study Image').trim().slice(0, 255);
    const category = (req.body.category || 'Study Notes').trim().slice(0, 80);
    const aiAnalysis = (req.body.aiAnalysis || '').trim().slice(0, 2000);
    const fileId = crypto.randomUUID();
    const safeName = sanitizeFileName(req.file.originalname);
    const storagePath = `${userId}/${fileId}/${safeName}`;
    const mimeType = resolveCanonicalMimeType(req.file.originalname, req.file.mimetype);

    await ensureProfileExists(req);

    const { error: uploadErr } = await req.supabase.storage
      .from(BUCKET_NAME)
      .upload(storagePath, req.file.buffer, {
        contentType: mimeType,
        upsert: false
      });

    if (uploadErr) return handleSupabaseError(res, uploadErr, 'Failed to upload image');

    const { data, error } = await req.supabase
      .from('academic_files')
      .insert({
        id: fileId,
        owner_id: userId,
        title,
        description: aiAnalysis,
        category,
        subject: req.body.subject || category,
        file_name: req.file.originalname,
        storage_path: storagePath,
        mime_type: mimeType,
        file_type: 'image',
        file_size_bytes: req.file.size,
        visibility: 'private'
      })
      .select('*')
      .single();

    if (error) {
      await req.supabase.storage.from(BUCKET_NAME).remove([storagePath]);
      return handleSupabaseError(res, error, 'Failed to save image metadata');
    }

    const { data: s } = await req.supabase.storage.from(BUCKET_NAME).createSignedUrl(storagePath, 300);

    return res.status(201).json({
      success: true,
      message: 'Study image uploaded securely!',
      data: {
        id: data.id,
        title: data.title,
        category: data.category,
        url: s?.signedUrl || '',
        aiAnalysis: data.description || '',
        ocrText: data.subject || '',
        isFavorite: Boolean(data.is_favorite),
        createdAt: data.created_at
      }
    });
  } catch (error) {
    return handleSupabaseError(res, error, 'Failed to upload image');
  }
};

export const toggleFavorite = async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) return res.status(400).json({ success: false, message: 'Invalid image ID.' });
    const { data: row, error: fetchErr } = await req.supabase
      .from('academic_files')
      .select('id, is_favorite')
      .eq('id', id)
      .eq('owner_id', req.user.id)
      .maybeSingle();

    if (fetchErr) return handleSupabaseError(res, fetchErr);
    if (!row) return res.status(404).json({ success: false, message: 'Image not found' });

    const { data, error } = await req.supabase
      .from('academic_files')
      .update({ is_favorite: !row.is_favorite })
      .eq('id', id)
      .eq('owner_id', req.user.id)
      .select('id, is_favorite')
      .single();

    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, data: { id: data.id, isFavorite: data.is_favorite } });
  } catch (error) {
    return handleSupabaseError(res, error, 'Error toggling favorite');
  }
};

export const deleteImage = async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) return res.status(400).json({ success: false, message: 'Invalid image ID.' });
    const { data: row, error: fetchErr } = await req.supabase
      .from('academic_files')
      .select('id, storage_path')
      .eq('id', id)
      .eq('owner_id', req.user.id)
      .maybeSingle();

    if (fetchErr) return handleSupabaseError(res, fetchErr);
    if (!row) return res.status(404).json({ success: false, message: 'Image not found' });

    const { error } = await req.supabase
      .from('academic_files')
      .delete()
      .eq('id', id)
      .eq('owner_id', req.user.id);

    if (error) return handleSupabaseError(res, error);
    if (row.storage_path) {
      await req.supabase.storage.from(BUCKET_NAME).remove([row.storage_path]);
    }
    return res.json({ success: true, message: 'Image deleted successfully' });
  } catch (error) {
    return handleSupabaseError(res, error, 'Error deleting image');
  }
};

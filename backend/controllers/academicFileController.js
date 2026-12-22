import crypto from 'crypto';
import { handleSupabaseError, ensureProfileExists } from '../middleware/authMiddleware.js';
import { sanitizeFileName, inferFileType, resolveCanonicalMimeType } from '../middleware/uploadMiddleware.js';

const BUCKET_NAME = 'academic-files';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_VISIBILITIES = new Set(['private', 'selected', 'friends']);

function parseRecipientIds(raw) {
  if (!raw) return [];
  let arr = [];
  if (Array.isArray(raw)) {
    arr = raw;
  } else if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      arr = Array.isArray(parsed) ? parsed : raw.split(',');
    } catch {
      arr = raw.split(',');
    }
  }
  return [...new Set(arr.map((id) => String(id).trim()).filter((id) => UUID_REGEX.test(id)))];
}

/**
 * POST /api/academic-files
 * Upload an academic file to private Supabase Storage and apply visibility/shares atomically.
 */
export const uploadAcademicFile = async (req, res) => {
  try {
    const userId = req.user.id;
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please select a file to upload.' });
    }

    const title = (req.body.title || req.file.originalname || 'Untitled Resource').trim().slice(0, 255);
    const description = (req.body.description || '').trim().slice(0, 1000);
    const category = (req.body.category || 'Class Notes').trim().slice(0, 80);
    const subject = (req.body.subject || 'General').trim().slice(0, 120);
    const courseId = req.body.courseId && UUID_REGEX.test(req.body.courseId) ? req.body.courseId : null;
    const visibility = VALID_VISIBILITIES.has(req.body.visibility) ? req.body.visibility : 'private';
    const recipientIds = parseRecipientIds(req.body.recipientIds);

    const fileId = crypto.randomUUID();
    const safeName = sanitizeFileName(req.file.originalname);
    const storagePath = `${userId}/${fileId}/${safeName}`;
    const mimeType = resolveCanonicalMimeType(req.file.originalname, req.file.mimetype);
    const fileType = inferFileType(req.file.originalname, mimeType);

    // Ensure profile row exists so FK academic_files.owner_id & XP trigger never fail
    await ensureProfileExists(req);

    // 1. Upload binary to PRIVATE bucket (Storage RLS verifies prefix === auth.uid())
    const { error: uploadErr } = await req.supabase.storage
      .from(BUCKET_NAME)
      .upload(storagePath, req.file.buffer, {
        contentType: mimeType,
        upsert: false
      });

    if (uploadErr) {
      return handleSupabaseError(res, uploadErr, 'Failed to upload file to secure storage');
    }

    // 2. Insert metadata record (default private first, then update sharing via atomic RPC)
    const { data: inserted, error: dbErr } = await req.supabase
      .from('academic_files')
      .insert({
        id: fileId,
        owner_id: userId,
        course_id: courseId,
        title,
        description,
        category,
        subject,
        file_name: req.file.originalname,
        storage_path: storagePath,
        mime_type: mimeType,
        file_type: fileType,
        file_size_bytes: req.file.size,
        visibility: 'private'
      })
      .select('*')
      .single();

    if (dbErr) {
      // Clean up orphaned storage object on DB failure
      await req.supabase.storage.from(BUCKET_NAME).remove([storagePath]);
      return handleSupabaseError(res, dbErr, 'Failed to save file metadata');
    }

    // 3. Apply sharing permissions & send notifications if shared
    let finalFile = inserted;
    if (visibility !== 'private') {
      const { data: sharedFile, error: shareErr } = await req.supabase.rpc('update_file_sharing', {
        target_file_id: fileId,
        new_visibility: visibility,
        recipient_ids: visibility === 'selected' ? recipientIds : []
      });
      if (shareErr) {
        return handleSupabaseError(res, shareErr, 'File uploaded, but failed to apply sharing settings');
      }
      finalFile = sharedFile || inserted;
    }

    return res.status(201).json({
      success: true,
      message: 'Academic file uploaded securely!',
      data: finalFile
    });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to upload academic file');
  }
};

/**
 * GET /api/academic-files/mine
 * Returns all files owned by the current user, including who each file is shared with.
 */
export const getMyAcademicFiles = async (req, res) => {
  try {
    const userId = req.user.id;
    const { visibility, category, q, favorites } = req.query;

    let query = req.supabase
      .from('academic_files')
      .select(`
        *,
        file_shares (
          id,
          shared_with_user_id,
          created_at,
          recipient:profiles!file_shares_shared_with_user_id_fkey (id, name, avatar, college_name, course, branch)
        )
      `)
      .eq('owner_id', userId)
      .order('created_at', { ascending: false });

    if (visibility && VALID_VISIBILITIES.has(visibility)) {
      query = query.eq('visibility', visibility);
    }
    if (category && category !== 'All') {
      query = query.eq('category', category);
    }
    if (favorites === 'true') {
      query = query.eq('is_favorite', true);
    }

    const { data, error } = await query;
    if (error) return handleSupabaseError(res, error, 'Failed to fetch your academic files');

    let files = data || [];
    if (typeof q === 'string' && q.trim()) {
      const term = q.trim().toLowerCase();
      files = files.filter(
        (f) =>
          (f.title || '').toLowerCase().includes(term) ||
          (f.file_name || '').toLowerCase().includes(term) ||
          (f.subject || '').toLowerCase().includes(term) ||
          (f.category || '').toLowerCase().includes(term) ||
          (f.description || '').toLowerCase().includes(term)
      );
    }

    return res.json({ success: true, count: files.length, data: files });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to fetch your academic files');
  }
};

/**
 * GET /api/academic-files/shared-with-me
 * Returns files shared with the current user by accepted friends.
 * PostgreSQL RLS guarantees ONLY authorized files are returned!
 */
export const getSharedWithMeFiles = async (req, res) => {
  try {
    const userId = req.user.id;
    const { category, fileType, ownerId, q } = req.query;

    let query = req.supabase
      .from('academic_files')
      .select(`
        id, owner_id, course_id, title, description, category, subject,
        file_name, mime_type, file_type, file_size_bytes, visibility, created_at, updated_at,
        owner:profiles!academic_files_owner_id_fkey (id, name, avatar, college_name, course, branch)
      `)
      .neq('owner_id', userId)
      .order('created_at', { ascending: false });

    if (category && category !== 'All') {
      query = query.eq('category', category);
    }
    if (fileType && fileType !== 'All') {
      query = query.eq('file_type', fileType);
    }
    if (ownerId && UUID_REGEX.test(ownerId)) {
      query = query.eq('owner_id', ownerId);
    }

    const { data, error } = await query;
    if (error) return handleSupabaseError(res, error, 'Failed to fetch shared files');

    let files = data || [];
    if (typeof q === 'string' && q.trim()) {
      const term = q.trim().toLowerCase();
      files = files.filter(
        (f) =>
          (f.title || '').toLowerCase().includes(term) ||
          (f.file_name || '').toLowerCase().includes(term) ||
          (f.subject || '').toLowerCase().includes(term) ||
          (f.category || '').toLowerCase().includes(term) ||
          (f.owner?.name || '').toLowerCase().includes(term)
      );
    }

    return res.json({ success: true, count: files.length, data: files });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to fetch shared files');
  }
};

/**
 * GET /api/academic-files/:id/access
 * Returns a short-lived signed URL (120 seconds) ONLY if RLS authorizes access!
 * Never returns permanent public URLs.
 */
export const getSignedFileAccess = async (req, res) => {
  try {
    const fileId = req.params.id;
    const download = req.query.download === 'true';

    if (!UUID_REGEX.test(fileId)) {
      return res.status(400).json({ success: false, message: 'Invalid file ID.' });
    }

    // RLS check: returns null/empty if user is not owner, not accepted friend, or share was revoked!
    const { data: fileRow, error } = await req.supabase
      .from('academic_files')
      .select('id, owner_id, title, file_name, storage_path, mime_type, file_type, file_size_bytes, visibility')
      .eq('id', fileId)
      .maybeSingle();

    if (error) return handleSupabaseError(res, error, 'Failed to verify file access');
    if (!fileRow) {
      return res.status(403).json({
        success: false,
        code: 'ACCESS_DENIED',
        message: 'You do not have permission to access this file (it may be private, unshared, or removed).'
      });
    }

    // Generate short-lived signed URL via user-scoped client (Storage RLS also enforces access!)
    const { data: signed, error: signErr } = await req.supabase.storage
      .from(BUCKET_NAME)
      .createSignedUrl(fileRow.storage_path, 120, download ? { download: fileRow.file_name } : undefined);

    if (signErr || !signed?.signedUrl) {
      return handleSupabaseError(res, signErr || new Error('Could not generate secure download URL'), 'Failed to create signed access URL');
    }

    return res.json({
      success: true,
      data: {
        file: {
          id: fileRow.id,
          title: fileRow.title,
          file_name: fileRow.file_name,
          mime_type: fileRow.mime_type,
          file_type: fileRow.file_type,
          file_size_bytes: fileRow.file_size_bytes
        },
        signedUrl: signed.signedUrl,
        expiresInSeconds: 120
      }
    });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to access file');
  }
};

/**
 * PUT /api/academic-files/:id/sharing
 * Change visibility ('private' | 'selected' | 'friends') and selected friend recipients atomically.
 */
export const updateFileSharing = async (req, res) => {
  try {
    const fileId = req.params.id;
    const { visibility, recipientIds } = req.body || {};

    if (!UUID_REGEX.test(fileId)) {
      return res.status(400).json({ success: false, message: 'Invalid file ID.' });
    }
    if (!VALID_VISIBILITIES.has(visibility)) {
      return res.status(400).json({ success: false, message: 'Visibility must be private, selected, or friends.' });
    }

    const cleanRecipients = parseRecipientIds(recipientIds);
    const { data, error } = await req.supabase.rpc('update_file_sharing', {
      target_file_id: fileId,
      new_visibility: visibility,
      recipient_ids: visibility === 'selected' ? cleanRecipients : []
    });

    if (error) return handleSupabaseError(res, error, 'Failed to update sharing settings');
    return res.json({
      success: true,
      message: 'Sharing permissions updated successfully.',
      data
    });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to update sharing settings');
  }
};

/**
 * DELETE /api/academic-files/:id/shares/:targetUserId
 * Immediately revoke a specific friend's access to a file.
 */
export const revokeFileShare = async (req, res) => {
  try {
    const { id: fileId, targetUserId } = req.params;
    if (!UUID_REGEX.test(fileId) || !UUID_REGEX.test(targetUserId)) {
      return res.status(400).json({ success: false, message: 'Invalid file or user ID.' });
    }

    const { error } = await req.supabase.rpc('revoke_file_share', {
      target_file_id: fileId,
      target_user_id: targetUserId
    });

    if (error) return handleSupabaseError(res, error, 'Failed to revoke access');
    return res.json({
      success: true,
      message: 'Access revoked immediately.'
    });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to revoke access');
  }
};

/**
 * PATCH /api/academic-files/:id/favorite
 * Toggle favorite status on the owner's file.
 */
export const toggleFavoriteFile = async (req, res) => {
  try {
    const fileId = req.params.id;
    if (!UUID_REGEX.test(fileId)) {
      return res.status(400).json({ success: false, message: 'Invalid file ID.' });
    }

    const { data: current, error: fetchErr } = await req.supabase
      .from('academic_files')
      .select('id, is_favorite')
      .eq('id', fileId)
      .eq('owner_id', req.user.id)
      .maybeSingle();

    if (fetchErr) return handleSupabaseError(res, fetchErr);
    if (!current) {
      return res.status(404).json({ success: false, message: 'File not found.' });
    }

    const { data, error } = await req.supabase
      .from('academic_files')
      .update({ is_favorite: !current.is_favorite })
      .eq('id', fileId)
      .eq('owner_id', req.user.id)
      .select('*')
      .single();

    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to update favorite status');
  }
};

/**
 * DELETE /api/academic-files/:id
 * Delete file metadata + storage object (owner only).
 */
export const deleteAcademicFile = async (req, res) => {
  try {
    const fileId = req.params.id;
    if (!UUID_REGEX.test(fileId)) {
      return res.status(400).json({ success: false, message: 'Invalid file ID.' });
    }

    const { data: fileRow, error: fetchErr } = await req.supabase
      .from('academic_files')
      .select('id, storage_path, owner_id')
      .eq('id', fileId)
      .eq('owner_id', req.user.id)
      .maybeSingle();

    if (fetchErr) return handleSupabaseError(res, fetchErr);
    if (!fileRow) {
      return res.status(404).json({ success: false, message: 'File not found or not authorized to delete.' });
    }

    // Delete DB row first (cascades file_shares)
    const { error: delErr } = await req.supabase
      .from('academic_files')
      .delete()
      .eq('id', fileId)
      .eq('owner_id', req.user.id);

    if (delErr) return handleSupabaseError(res, delErr, 'Failed to delete file');

    // Remove binary object from private storage
    if (fileRow.storage_path) {
      await req.supabase.storage.from(BUCKET_NAME).remove([fileRow.storage_path]);
    }

    return res.json({ success: true, message: 'File deleted permanently.' });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to delete file');
  }
};

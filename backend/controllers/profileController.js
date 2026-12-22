import crypto from 'crypto';
import { handleSupabaseError, ensureProfileExists } from '../middleware/authMiddleware.js';
import { detectImageMimeFromBytes } from '../middleware/uploadMiddleware.js';

const AVATAR_BUCKET = 'avatars';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * GET /api/profiles/me
 * Ensures the authenticated user has a profile row and returns it.
 */
export const getMyProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { data, error } = await req.supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) return handleSupabaseError(res, error, 'Failed to load profile');

    if (!data) {
      const meta = req.user.user_metadata || {};
      const insertPayload = {
        id: userId,
        name: meta.name || meta.full_name || (req.user.email || 'student').split('@')[0],
        email: req.user.email || '',
        phone: meta.phone || '',
        gender: meta.gender || 'Other',
        avatar: meta.avatar || meta.avatar_url || meta.picture || '',
        college_name: meta.collegeName || '',
        course: meta.course || '',
        branch: meta.branch || '',
        standard: meta.standard || '',
        semester: meta.semester || '',
        interests: Array.isArray(meta.interests) ? meta.interests : [],
        learning_goals: meta.learningGoals || '',
        study_time: meta.studyTime || '',
        target_career: meta.targetCareer || '',
        skill_level: meta.skillLevel || '',
        github_username: meta.githubUsername || '',
        github_connected: Boolean(meta.githubConnected),
        onboarding_completed: Boolean(meta.onboardingCompleted)
      };

      const { data: created, error: createErr } = await req.supabase
        .from('profiles')
        .upsert(insertPayload, { onConflict: 'id' })
        .select('*')
        .single();

      if (createErr) return handleSupabaseError(res, createErr, 'Failed to initialize profile');
      return res.json({ success: true, data: created });
    }

    return res.json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to load profile');
  }
};

/**
 * PUT /api/profiles/me
 * Update only allowed fields on the authenticated user's profile.
 */
export const updateMyProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const b = req.body || {};

    const allowedUpdate = {};
    if (typeof b.name === 'string' && b.name.trim()) allowedUpdate.name = b.name.trim().slice(0, 120);
    if (typeof b.phone === 'string') allowedUpdate.phone = b.phone.trim().slice(0, 30);
    if (typeof b.gender === 'string') allowedUpdate.gender = b.gender.trim().slice(0, 20);
    if (typeof b.avatar === 'string') allowedUpdate.avatar = b.avatar.trim();
    if (typeof b.bio === 'string') allowedUpdate.bio = b.bio.trim().slice(0, 600);
    if (typeof b.collegeName === 'string') allowedUpdate.college_name = b.collegeName.trim().slice(0, 255);
    if (typeof b.college_name === 'string') allowedUpdate.college_name = b.college_name.trim().slice(0, 255);
    if (typeof b.course === 'string') allowedUpdate.course = b.course.trim().slice(0, 120);
    if (typeof b.branch === 'string') allowedUpdate.branch = b.branch.trim().slice(0, 120);
    if (typeof b.standard === 'string') allowedUpdate.standard = b.standard.trim().slice(0, 100);
    if (typeof b.semester === 'string') allowedUpdate.semester = b.semester.trim().slice(0, 50);
    if (Array.isArray(b.interests)) {
      allowedUpdate.interests = b.interests.map((i) => String(i).trim()).filter(Boolean).slice(0, 20);
    }
    if (typeof b.learningGoals === 'string') allowedUpdate.learning_goals = b.learningGoals.trim().slice(0, 500);
    if (typeof b.learning_goals === 'string') allowedUpdate.learning_goals = b.learning_goals.trim().slice(0, 500);
    if (typeof b.studyTime === 'string') allowedUpdate.study_time = b.studyTime.trim().slice(0, 100);
    if (typeof b.study_time === 'string') allowedUpdate.study_time = b.study_time.trim().slice(0, 100);
    if (typeof b.targetCareer === 'string') allowedUpdate.target_career = b.targetCareer.trim().slice(0, 120);
    if (typeof b.target_career === 'string') allowedUpdate.target_career = b.target_career.trim().slice(0, 120);
    if (typeof b.skillLevel === 'string') allowedUpdate.skill_level = b.skillLevel.trim().slice(0, 120);
    if (typeof b.skill_level === 'string') allowedUpdate.skill_level = b.skill_level.trim().slice(0, 120);
    if (typeof b.githubUsername === 'string') allowedUpdate.github_username = b.githubUsername.trim().slice(0, 100);
    if (typeof b.github_username === 'string') allowedUpdate.github_username = b.github_username.trim().slice(0, 100);
    if (typeof b.githubConnected === 'boolean') allowedUpdate.github_connected = b.githubConnected;
    if (typeof b.github_connected === 'boolean') allowedUpdate.github_connected = b.github_connected;
    if (typeof b.isProfileDiscoverable === 'boolean') allowedUpdate.is_profile_discoverable = b.isProfileDiscoverable;
    if (typeof b.is_profile_discoverable === 'boolean') allowedUpdate.is_profile_discoverable = b.is_profile_discoverable;
    if (typeof b.onboardingCompleted === 'boolean') allowedUpdate.onboarding_completed = b.onboardingCompleted;
    if (typeof b.onboarding_completed === 'boolean') allowedUpdate.onboarding_completed = b.onboarding_completed;

    // Ensure profile row exists first so partial updates NEVER overwrite custom name/avatar!
    await ensureProfileExists(req);

    if (Object.keys(allowedUpdate).length === 0) {
      const { data: current, error: curErr } = await req.supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      if (curErr) return handleSupabaseError(res, curErr, 'Failed to load profile');
      return res.json({ success: true, message: 'No changes to save.', data: current });
    }

    const { data, error } = await req.supabase
      .from('profiles')
      .update(allowedUpdate)
      .eq('id', userId)
      .select('*')
      .single();

    if (error) return handleSupabaseError(res, error, 'Failed to update profile');
    return res.json({ success: true, message: 'Profile updated successfully.', data });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to update profile');
  }
};

/**
 * GET /api/profiles/discover?q=...
 * Search registered students by name, email, college, course, or branch.
 * Uses privacy-safe RPC that never exposes phone numbers.
 */
export const discoverStudents = async (req, res) => {
  try {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const { data, error } = await req.supabase.rpc('search_students', {
      search_query: query
    });

    if (error) return handleSupabaseError(res, error, 'Failed to search students');
    return res.json({ success: true, count: (data || []).length, data: data || [] });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to search students');
  }
};

/**
 * GET /api/profiles/:id
 * Fetch a student's safe public profile + relationship status + accessible shared files count.
 */
export const getStudentProfileById = async (req, res) => {
  try {
    const targetId = req.params.id;
    if (!UUID_REGEX.test(targetId)) {
      return res.status(400).json({ success: false, message: 'Invalid student profile ID.' });
    }
    const { data, error } = await req.supabase.rpc('get_student_profile', {
      target_user_id: targetId
    });

    if (error) return handleSupabaseError(res, error, 'Failed to load student profile');
    const profile = Array.isArray(data) ? data[0] : data;
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    // Fetch academic files this user is permitted to see from targetId (RLS enforces access)
    let sharedFiles = [];
    if (profile.relationship_status === 'connected' || profile.relationship_status === 'self') {
      const { data: filesData } = await req.supabase
        .from('academic_files')
        .select('id, title, description, category, subject, file_name, file_type, mime_type, file_size_bytes, visibility, created_at')
        .eq('owner_id', targetId)
        .order('created_at', { ascending: false });
      sharedFiles = filesData || [];
    }

    return res.json({
      success: true,
      data: {
        ...profile,
        shared_files: sharedFiles
      }
    });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to load student profile');
  }
};

/**
 * POST /api/profiles/me/avatar
 * Securely uploads a cropped profile picture (JPG, PNG, WebP, max 5 MB)
 * with server-side magic-byte validation, saves path in profiles.avatar_path,
 * and cleans up the user's previous avatar safely.
 */
export const uploadMyAvatar = async (req, res) => {
  try {
    const userId = req.user.id;
    if (!req.file?.buffer) {
      return res.status(400).json({ success: false, message: 'Please select an image to upload.' });
    }

    const detected = detectImageMimeFromBytes(req.file.buffer);
    if (!detected) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or corrupted image file. Only genuine JPG, PNG, and WebP images are allowed.'
      });
    }

    // Read previous avatar_path for safe cleanup AFTER new upload succeeds
    await ensureProfileExists(req);
    const { data: existingProfile } = await req.supabase
      .from('profiles')
      .select('avatar_path')
      .eq('id', userId)
      .maybeSingle();

    const oldPath = existingProfile?.avatar_path || '';
    const newPath = `${userId}/${crypto.randomUUID()}.${detected.ext}`;

    const { error: uploadErr } = await req.supabase.storage
      .from(AVATAR_BUCKET)
      .upload(newPath, req.file.buffer, {
        contentType: detected.mime,
        upsert: false,
        cacheControl: '3600'
      });

    if (uploadErr) {
      return handleSupabaseError(res, uploadErr, 'Failed to upload profile picture to storage.');
    }

    const { data: publicData } = req.supabase.storage
      .from(AVATAR_BUCKET)
      .getPublicUrl(newPath);
    const avatarUrl = publicData?.publicUrl || '';

    const { data: updated, error: dbErr } = await req.supabase
      .from('profiles')
      .update({ avatar: avatarUrl, avatar_path: newPath })
      .eq('id', userId)
      .select('*')
      .single();

    if (dbErr) {
      await req.supabase.storage.from(AVATAR_BUCKET).remove([newPath]);
      return handleSupabaseError(res, dbErr, 'Failed to save profile picture reference.');
    }

    // Safely delete old avatar ONLY if it belongs to this user's own folder
    if (oldPath && oldPath.startsWith(`${userId}/`) && oldPath !== newPath) {
      await req.supabase.storage.from(AVATAR_BUCKET).remove([oldPath]);
    }

    return res.json({
      success: true,
      message: 'Profile picture updated!',
      data: {
        avatar: updated.avatar,
        avatar_path: updated.avatar_path,
        profile: updated
      }
    });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to upload profile picture.');
  }
};

/**
 * DELETE /api/profiles/me/avatar
 * Removes the student's uploaded profile picture and restores the default initials avatar.
 */
export const removeMyAvatar = async (req, res) => {
  try {
    const userId = req.user.id;
    await ensureProfileExists(req);
    const { data: existingProfile } = await req.supabase
      .from('profiles')
      .select('avatar_path')
      .eq('id', userId)
      .maybeSingle();

    const oldPath = existingProfile?.avatar_path || '';

    const { data: updated, error: dbErr } = await req.supabase
      .from('profiles')
      .update({ avatar: '', avatar_path: '' })
      .eq('id', userId)
      .select('*')
      .maybeSingle();

    if (dbErr) {
      return handleSupabaseError(res, dbErr, 'Failed to remove profile picture.');
    }

    if (oldPath && oldPath.startsWith(`${userId}/`)) {
      await req.supabase.storage.from(AVATAR_BUCKET).remove([oldPath]);
    }

    return res.json({
      success: true,
      message: 'Profile picture removed. Default avatar restored.',
      data: {
        avatar: '',
        avatar_path: '',
        profile: updated
      }
    });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to remove profile picture.');
  }
};

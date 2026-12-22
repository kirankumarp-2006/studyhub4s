import supabase, { createUserSupabaseClient, isSupabaseConfigured } from '../config/supabase.js';

/**
 * Extract bearer token from Authorization header.
 */
const extractBearerToken = (req) => {
  const header = req.headers.authorization || req.headers.Authorization || '';
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
};

/**
 * Mandatory auth middleware for all protected StudyHub AI API endpoints.
 * Verifies the JWT against Supabase Auth and attaches:
 *   - req.user (authenticated Supabase user object)
 *   - req.accessToken (verified JWT)
 *   - req.supabase (RLS-scoped Supabase client acting as req.user)
 */
export const requireAuth = async (req, res, next) => {
  try {
    if (!isSupabaseConfigured || !supabase) {
      return res.status(503).json({
        success: false,
        code: 'SUPABASE_NOT_CONFIGURED',
        message: 'Supabase authentication is not configured on the server.'
      });
    }

    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({
        success: false,
        code: 'AUTH_REQUIRED',
        message: 'Authentication token is required. Please log in.'
      });
    }

    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) {
      return res.status(401).json({
        success: false,
        code: 'INVALID_TOKEN',
        message: 'Your session has expired or is invalid. Please log in again.'
      });
    }

    req.user = data.user;
    req.accessToken = token;
    req.supabase = createUserSupabaseClient(token);
    return next();
  } catch (err) {
    console.error('Auth middleware error:', err.message);
    return res.status(401).json({
      success: false,
      code: 'AUTH_ERROR',
      message: 'Authentication verification failed.'
    });
  }
};

/**
 * Ensure the authenticated user always has a corresponding public.profiles row
 * before inserting into tables with FK references to public.profiles(id)
 * (prevents 23503 foreign-key failures and PGRST116 errors for pre-existing auth users).
 */
export const ensureProfileExists = async (req) => {
  const userId = req.user?.id;
  if (!userId || !req.supabase) return null;

  const { data: existing, error: selErr } = await req.supabase
    .from('profiles')
    .select('id')
    .eq('id', userId)
    .maybeSingle();

  if (selErr) return null;
  if (existing?.id) return existing;

  const meta = req.user.user_metadata || {};
  const payload = {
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

  const { data: created } = await req.supabase
    .from('profiles')
    .upsert(payload, { onConflict: 'id' })
    .select('id')
    .maybeSingle();

  return created || null;
};

/**
 * Helper to translate Supabase PostgreSQL and Storage errors into
 * clear, accurate HTTP responses for the frontend.
 */
export const handleSupabaseError = (res, error, fallbackMessage = 'Database request failed') => {
  const code = String(error?.code || '');
  const statusCodeNum = Number(error?.status || error?.statusCode) || 0;
  const msg = error?.message || fallbackMessage;
  const lower = msg.toLowerCase();

  // Supabase Storage invalid MIME / payload size errors
  if (statusCodeNum === 415 || code === 'InvalidMimeType' || lower.includes('mime type')) {
    return res.status(415).json({
      success: false,
      code: 'INVALID_MIME_TYPE',
      message: msg || 'This file format is not supported by storage.'
    });
  }

  if (statusCodeNum === 413 || code === 'PayloadTooLarge' || lower.includes('exceeded the maximum allowed size')) {
    return res.status(413).json({
      success: false,
      code: 'FILE_TOO_LARGE',
      message: msg || 'File exceeds the maximum allowed upload size.'
    });
  }

  if (code === 'NoSuchBucket' || lower.includes('bucket not found')) {
    return res.status(503).json({
      success: false,
      code: 'STORAGE_BUCKET_MISSING',
      message: 'Storage bucket is not configured yet. Please run RUN_ALL_MIGRATIONS.sql in your Supabase SQL Editor.',
      details: msg
    });
  }

  if (
    code === '42P01' || // undefined_table
    code === '42883' || // undefined_function
    code === '42703' || // undefined_column
    code === 'PGRST205' || // table not found in schema cache
    code === 'PGRST202' || // function not found in schema cache
    code === 'PGRST204' || // column not found in schema cache
    msg.includes('Could not find the table') ||
    msg.includes('Could not find the function') ||
    msg.includes('Could not find the column')
  ) {
    return res.status(503).json({
      success: false,
      code: 'MIGRATION_REQUIRED',
      message: 'Database schema needs updating. Please run backend/models/migrations/RUN_ALL_MIGRATIONS.sql in your Supabase SQL Editor.',
      details: msg
    });
  }

  if (code === '22P02') {
    return res.status(400).json({
      success: false,
      code: 'INVALID_ID',
      message: 'Invalid identifier format.'
    });
  }

  if (code === '23503') {
    return res.status(400).json({
      success: false,
      code: 'REFERENCE_ERROR',
      message: 'Related record not found (your student profile may be missing). Please refresh and try again.',
      details: msg
    });
  }

  if (code === '42501' || statusCodeNum === 403 || lower.includes('row-level security') || lower.includes('permission denied')) {
    return res.status(403).json({
      success: false,
      code: 'FORBIDDEN',
      message: msg || 'You do not have permission to perform this action.'
    });
  }

  if (code === '23505') {
    return res.status(409).json({
      success: false,
      code: 'CONFLICT',
      message: 'This record already exists.'
    });
  }

  if (code === 'PGRST116' || statusCodeNum === 404 || lower.includes('not found')) {
    return res.status(404).json({
      success: false,
      code: 'NOT_FOUND',
      message: msg
    });
  }

  return res.status(statusCodeNum >= 400 && statusCodeNum < 600 ? statusCodeNum : 400).json({
    success: false,
    message: msg
  });
};

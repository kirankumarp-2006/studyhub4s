-- ============================================================================
-- StudyHub AI — Complete Supabase / PostgreSQL Migration (001)
-- Includes:
--   1. profiles (synced with auth.users, privacy-safe public academic fields)
--   2. friend_requests (pending/accepted/rejected, no duplicates/self-requests)
--   3. friendships (normalized pair u1 < u2, guaranteed uniqueness)
--   4. courses, notes, study_tasks, exams, study_sessions (persistent student tools)
--   5. academic_files & file_shares (private | selected | friends visibility)
--   6. notifications (real-time backend notifications for social & file events)
--   7. Private Supabase Storage bucket 'academic-files' + RLS policies
--   8. Security-definer helper functions & atomic RPCs
--   9. Row Level Security on all tables
--
-- How to apply:
--   Open Supabase Dashboard -> SQL Editor -> Paste & Run this entire script.
--   This migration is idempotent (safe to re-run).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ────────────────────────────────────────────────────────────────────────────
-- 1. PROFILES TABLE (public academic profile synced with auth.users)
-- ────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL DEFAULT 'Student',
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(30) DEFAULT '',
    gender VARCHAR(20) DEFAULT 'Other',
    avatar TEXT DEFAULT '',
    bio TEXT DEFAULT '',
    college_name VARCHAR(255) DEFAULT '',
    course VARCHAR(120) DEFAULT '',
    branch VARCHAR(120) DEFAULT '',
    standard VARCHAR(100) DEFAULT '',
    semester VARCHAR(50) DEFAULT '',
    interests TEXT[] DEFAULT '{}',
    learning_goals TEXT DEFAULT '',
    study_time VARCHAR(100) DEFAULT '',
    target_career VARCHAR(120) DEFAULT '',
    skill_level VARCHAR(120) DEFAULT '',
    github_username VARCHAR(100) DEFAULT '',
    github_connected BOOLEAN DEFAULT false,
    is_profile_discoverable BOOLEAN DEFAULT true,
    onboarding_completed BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_name ON public.profiles (lower(name));
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles (lower(email));
CREATE INDEX IF NOT EXISTS idx_profiles_college ON public.profiles (lower(college_name));
CREATE INDEX IF NOT EXISTS idx_profiles_course ON public.profiles (lower(course));

-- Safe updated_at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Automatically sync new auth.users rows into public.profiles
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    meta JSONB := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
    default_name TEXT;
    default_avatar TEXT;
BEGIN
    default_name := COALESCE(
        NULLIF(meta->>'name', ''),
        NULLIF(meta->>'full_name', ''),
        split_part(COALESCE(NEW.email, 'student@studyhub.ai'), '@', 1)
    );
    default_avatar := COALESCE(
        NULLIF(meta->>'avatar', ''),
        NULLIF(meta->>'avatar_url', ''),
        NULLIF(meta->>'picture', ''),
        'https://api.dicebear.com/9.x/notionists/svg?seed=' || encode(convert_to(COALESCE(NEW.email, NEW.id::text), 'UTF8'), 'hex')
    );

    INSERT INTO public.profiles (
        id, name, email, phone, gender, avatar, college_name, course, branch,
        standard, semester, target_career, skill_level, study_time,
        learning_goals, onboarding_completed
    )
    VALUES (
        NEW.id,
        default_name,
        COALESCE(NEW.email, ''),
        COALESCE(meta->>'phone', ''),
        COALESCE(meta->>'gender', 'Other'),
        default_avatar,
        COALESCE(meta->>'collegeName', ''),
        COALESCE(meta->>'course', ''),
        COALESCE(meta->>'branch', ''),
        COALESCE(meta->>'standard', ''),
        COALESCE(meta->>'semester', ''),
        COALESCE(meta->>'targetCareer', ''),
        COALESCE(meta->>'skillLevel', ''),
        COALESCE(meta->>'studyTime', ''),
        COALESCE(meta->>'learningGoals', ''),
        COALESCE((meta->>'onboardingCompleted')::boolean, false)
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        updated_at = now();

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Backfill existing auth.users into profiles
INSERT INTO public.profiles (
    id, name, email, phone, gender, avatar, college_name, course, branch,
    standard, semester, target_career, skill_level, study_time,
    learning_goals, onboarding_completed
)
SELECT
    u.id,
    COALESCE(
        NULLIF(u.raw_user_meta_data->>'name', ''),
        NULLIF(u.raw_user_meta_data->>'full_name', ''),
        split_part(COALESCE(u.email, 'student'), '@', 1)
    ),
    COALESCE(u.email, ''),
    COALESCE(u.raw_user_meta_data->>'phone', ''),
    COALESCE(u.raw_user_meta_data->>'gender', 'Other'),
    COALESCE(
        NULLIF(u.raw_user_meta_data->>'avatar', ''),
        NULLIF(u.raw_user_meta_data->>'avatar_url', ''),
        NULLIF(u.raw_user_meta_data->>'picture', ''),
        ''
    ),
    COALESCE(u.raw_user_meta_data->>'collegeName', ''),
    COALESCE(u.raw_user_meta_data->>'course', ''),
    COALESCE(u.raw_user_meta_data->>'branch', ''),
    COALESCE(u.raw_user_meta_data->>'standard', ''),
    COALESCE(u.raw_user_meta_data->>'semester', ''),
    COALESCE(u.raw_user_meta_data->>'targetCareer', ''),
    COALESCE(u.raw_user_meta_data->>'skillLevel', ''),
    COALESCE(u.raw_user_meta_data->>'studyTime', ''),
    COALESCE(u.raw_user_meta_data->>'learningGoals', ''),
    COALESCE((u.raw_user_meta_data->>'onboardingCompleted')::boolean, false)
FROM auth.users u
ON CONFLICT (id) DO NOTHING;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. FRIEND REQUESTS TABLE
-- ────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.friend_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    receiver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'accepted', 'rejected')),
    message TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_friend_request_not_self CHECK (sender_id <> receiver_id)
);

-- Prevent duplicate pending requests in the same direction
CREATE UNIQUE INDEX IF NOT EXISTS uq_friend_requests_pending_pair
    ON public.friend_requests (sender_id, receiver_id)
    WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_friend_requests_receiver_status
    ON public.friend_requests (receiver_id, status);
CREATE INDEX IF NOT EXISTS idx_friend_requests_sender_status
    ON public.friend_requests (sender_id, status);

DROP TRIGGER IF EXISTS trg_friend_requests_updated_at ON public.friend_requests;
CREATE TRIGGER trg_friend_requests_updated_at
    BEFORE UPDATE ON public.friend_requests
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ────────────────────────────────────────────────────────────────────────────
-- 3. FRIENDSHIPS TABLE (normalized: user_id_1 < user_id_2)
-- ────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.friendships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id_1 UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    user_id_2 UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_friendship_ordered CHECK (user_id_1 < user_id_2),
    CONSTRAINT uq_friendship_pair UNIQUE (user_id_1, user_id_2)
);

CREATE INDEX IF NOT EXISTS idx_friendships_user1 ON public.friendships (user_id_1);
CREATE INDEX IF NOT EXISTS idx_friendships_user2 ON public.friendships (user_id_2);

-- ────────────────────────────────────────────────────────────────────────────
-- 4. COURSES, NOTES, STUDY TASKS, EXAMS, STUDY SESSIONS
-- ────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title VARCHAR(180) NOT NULL,
    code VARCHAR(40) DEFAULT '',
    instructor VARCHAR(120) DEFAULT '',
    semester VARCHAR(50) DEFAULT '',
    credits INTEGER DEFAULT 3 CHECK (credits >= 0 AND credits <= 12),
    description TEXT DEFAULT '',
    color VARCHAR(30) DEFAULT '#6366f1',
    progress INTEGER DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
    last_accessed_at TIMESTAMPTZ DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_courses_user_id ON public.courses (user_id);

DROP TRIGGER IF EXISTS trg_courses_updated_at ON public.courses;
CREATE TRIGGER trg_courses_updated_at
    BEFORE UPDATE ON public.courses
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL DEFAULT 'Untitled Note',
    content TEXT DEFAULT '',
    subject VARCHAR(120) DEFAULT 'General',
    category VARCHAR(80) DEFAULT 'General',
    color VARCHAR(40) DEFAULT 'Dark Glass',
    is_pinned BOOLEAN DEFAULT false,
    is_favorite BOOLEAN DEFAULT false,
    is_archived BOOLEAN DEFAULT false,
    reminder_enabled BOOLEAN DEFAULT false,
    reminder_date DATE,
    reminder_time VARCHAR(20),
    reminder_repeat VARCHAR(30) DEFAULT 'One-time',
    last_accessed_at TIMESTAMPTZ DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_notes_user_id ON public.notes (user_id);
CREATE INDEX IF NOT EXISTS idx_notes_course_id ON public.notes (course_id);
CREATE INDEX IF NOT EXISTS idx_notes_favorite ON public.notes (user_id, is_favorite) WHERE is_favorite = true;

DROP TRIGGER IF EXISTS trg_notes_updated_at ON public.notes;
CREATE TRIGGER trg_notes_updated_at
    BEFORE UPDATE ON public.notes
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.study_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT DEFAULT '',
    subject VARCHAR(120) DEFAULT 'General',
    day_label VARCHAR(40) DEFAULT 'Day 1',
    due_date DATE,
    priority VARCHAR(20) DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    status VARCHAR(30) DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Completed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_study_tasks_user_id ON public.study_tasks (user_id);
CREATE INDEX IF NOT EXISTS idx_study_tasks_due_date ON public.study_tasks (user_id, due_date);

DROP TRIGGER IF EXISTS trg_study_tasks_updated_at ON public.study_tasks;
CREATE TRIGGER trg_study_tasks_updated_at
    BEFORE UPDATE ON public.study_tasks
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.exams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    subject VARCHAR(120) DEFAULT '',
    exam_date DATE NOT NULL,
    exam_time VARCHAR(20) DEFAULT '',
    location VARCHAR(120) DEFAULT '',
    syllabus TEXT DEFAULT '',
    readiness INTEGER DEFAULT 0 CHECK (readiness >= 0 AND readiness <= 100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_exams_user_date ON public.exams (user_id, exam_date);

DROP TRIGGER IF EXISTS trg_exams_updated_at ON public.exams;
CREATE TRIGGER trg_exams_updated_at
    BEFORE UPDATE ON public.exams
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.study_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    subject VARCHAR(120) DEFAULT '',
    session_date DATE NOT NULL,
    start_time VARCHAR(10) NOT NULL DEFAULT '18:00',
    duration_minutes INTEGER NOT NULL DEFAULT 60 CHECK (duration_minutes >= 10 AND duration_minutes <= 600),
    notes TEXT DEFAULT '',
    completed BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_study_sessions_user_date ON public.study_sessions (user_id, session_date);

-- ────────────────────────────────────────────────────────────────────────────
-- 5. ACADEMIC FILES & FILE SHARES (Secure Sharing System)
-- ────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.academic_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT DEFAULT '',
    category VARCHAR(80) DEFAULT 'Class Notes',
    subject VARCHAR(120) DEFAULT 'General',
    file_name VARCHAR(255) NOT NULL,
    storage_path TEXT NOT NULL UNIQUE,
    mime_type VARCHAR(150) NOT NULL DEFAULT 'application/octet-stream',
    file_type VARCHAR(40) NOT NULL DEFAULT 'pdf',
    file_size_bytes BIGINT NOT NULL DEFAULT 0,
    visibility VARCHAR(20) NOT NULL DEFAULT 'private'
        CHECK (visibility IN ('private', 'selected', 'friends')),
    is_favorite BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_academic_files_owner ON public.academic_files (owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_academic_files_visibility ON public.academic_files (visibility);
CREATE INDEX IF NOT EXISTS idx_academic_files_category ON public.academic_files (category);

DROP TRIGGER IF EXISTS trg_academic_files_updated_at ON public.academic_files;
CREATE TRIGGER trg_academic_files_updated_at
    BEFORE UPDATE ON public.academic_files
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.file_shares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_id UUID NOT NULL REFERENCES public.academic_files(id) ON DELETE CASCADE,
    shared_by_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    shared_with_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_file_share_not_self CHECK (shared_by_user_id <> shared_with_user_id),
    CONSTRAINT uq_file_share_unique UNIQUE (file_id, shared_with_user_id)
);

CREATE INDEX IF NOT EXISTS idx_file_shares_file_id ON public.file_shares (file_id);
CREATE INDEX IF NOT EXISTS idx_file_shares_recipient ON public.file_shares (shared_with_user_id);
CREATE INDEX IF NOT EXISTS idx_file_shares_owner ON public.file_shares (shared_by_user_id);

-- ────────────────────────────────────────────────────────────────────────────
-- 6. NOTIFICATIONS TABLE
-- ────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    type VARCHAR(50) NOT NULL
        CHECK (type IN (
            'friend_request',
            'friend_accepted',
            'file_shared',
            'file_revoked',
            'reminder',
            'system'
        )),
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    link VARCHAR(255) DEFAULT '',
    metadata JSONB DEFAULT '{}'::jsonb,
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read
    ON public.notifications (user_id, is_read, created_at DESC);

-- ────────────────────────────────────────────────────────────────────────────
-- 7. LEGACY EXISTING TABLES (ensure exist with proper user isolation)
-- ────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.projects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(255) NOT NULL,
    domain VARCHAR(100) NOT NULL DEFAULT 'Computer Science',
    abstract TEXT,
    status VARCHAR(50) DEFAULT 'In Progress',
    progress INTEGER DEFAULT 0,
    collaborators TEXT[] DEFAULT '{}',
    owner_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    file_url TEXT NOT NULL,
    file_type VARCHAR(50) DEFAULT 'pdf',
    file_size VARCHAR(50),
    summary TEXT,
    extracted_text TEXT,
    uploader VARCHAR(100) DEFAULT 'Student',
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_chats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    prompt TEXT NOT NULL,
    response TEXT NOT NULL,
    category VARCHAR(50) DEFAULT 'Q&A',
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.images (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(100) DEFAULT 'General',
    tags TEXT[] DEFAULT '{}',
    url TEXT NOT NULL,
    thumbnail_url TEXT,
    file_size VARCHAR(50),
    dimensions VARCHAR(50),
    likes INTEGER DEFAULT 0,
    is_favorite BOOLEAN DEFAULT false,
    uploader VARCHAR(100) DEFAULT 'Student',
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ────────────────────────────────────────────────────────────────────────────
-- 8. SECURITY-DEFINER HELPER FUNCTIONS (prevent RLS recursion)
-- ────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.are_friends(user_a UUID, user_b UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT CASE
        WHEN user_a IS NULL OR user_b IS NULL OR user_a = user_b THEN false
        ELSE EXISTS (
            SELECT 1
            FROM public.friendships f
            WHERE f.user_id_1 = LEAST(user_a, user_b)
              AND f.user_id_2 = GREATEST(user_a, user_b)
        )
    END;
$$;

CREATE OR REPLACE FUNCTION public.is_file_owner(target_file_id UUID, check_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.academic_files af
        WHERE af.id = target_file_id
          AND af.owner_id = check_user_id
    );
$$;

CREATE OR REPLACE FUNCTION public.can_access_academic_file(target_file_id UUID, check_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.academic_files af
        WHERE af.id = target_file_id
          AND (
              af.owner_id = check_user_id
              OR (
                  af.visibility = 'friends'
                  AND public.are_friends(af.owner_id, check_user_id)
              )
              OR (
                  af.visibility = 'selected'
                  AND public.are_friends(af.owner_id, check_user_id)
                  AND EXISTS (
                      SELECT 1
                      FROM public.file_shares fs
                      WHERE fs.file_id = af.id
                        AND fs.shared_with_user_id = check_user_id
                  )
              )
          )
    );
$$;

CREATE OR REPLACE FUNCTION public.can_access_storage_object(obj_path TEXT, check_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.academic_files af
        WHERE af.storage_path = obj_path
          AND public.can_access_academic_file(af.id, check_user_id)
    );
$$;

-- ────────────────────────────────────────────────────────────────────────────
-- 9. ATOMIC RPC FUNCTIONS (validation + notifications + access revocation)
-- ────────────────────────────────────────────────────────────────────────────

-- Safe student search (does NOT expose phone numbers)
CREATE OR REPLACE FUNCTION public.search_students(search_query TEXT DEFAULT '')
RETURNS TABLE (
    id UUID,
    name VARCHAR,
    email VARCHAR,
    avatar TEXT,
    bio TEXT,
    college_name VARCHAR,
    course VARCHAR,
    branch VARCHAR,
    standard VARCHAR,
    semester VARCHAR,
    interests TEXT[],
    target_career VARCHAR,
    skill_level VARCHAR,
    github_username VARCHAR,
    relationship_status TEXT,
    pending_request_id UUID
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        p.id,
        p.name,
        p.email,
        p.avatar,
        p.bio,
        p.college_name,
        p.course,
        p.branch,
        p.standard,
        p.semester,
        p.interests,
        p.target_career,
        p.skill_level,
        p.github_username,
        CASE
            WHEN public.are_friends(auth.uid(), p.id) THEN 'connected'
            WHEN EXISTS (
                SELECT 1 FROM public.friend_requests fr
                WHERE fr.sender_id = auth.uid() AND fr.receiver_id = p.id AND fr.status = 'pending'
            ) THEN 'request_sent'
            WHEN EXISTS (
                SELECT 1 FROM public.friend_requests fr
                WHERE fr.sender_id = p.id AND fr.receiver_id = auth.uid() AND fr.status = 'pending'
            ) THEN 'incoming_request'
            ELSE 'none'
        END AS relationship_status,
        (
            SELECT fr.id FROM public.friend_requests fr
            WHERE fr.status = 'pending'
              AND (
                  (fr.sender_id = auth.uid() AND fr.receiver_id = p.id)
                  OR (fr.sender_id = p.id AND fr.receiver_id = auth.uid())
              )
            ORDER BY fr.created_at DESC
            LIMIT 1
        ) AS pending_request_id
    FROM public.profiles p
    WHERE auth.uid() IS NOT NULL
      AND p.id <> auth.uid()
      AND p.is_profile_discoverable = true
      AND (
          trim(COALESCE(search_query, '')) = ''
          OR lower(p.name) LIKE '%' || lower(trim(search_query)) || '%'
          OR lower(p.email) = lower(trim(search_query))
          OR lower(p.email) LIKE '%' || lower(trim(search_query)) || '%'
          OR lower(p.college_name) LIKE '%' || lower(trim(search_query)) || '%'
          OR lower(p.course) LIKE '%' || lower(trim(search_query)) || '%'
          OR lower(p.branch) LIKE '%' || lower(trim(search_query)) || '%'
      )
    ORDER BY p.name ASC
    LIMIT 50;
$$;

-- Get a single student's safe public profile + relationship status
CREATE OR REPLACE FUNCTION public.get_student_profile(target_user_id UUID)
RETURNS TABLE (
    id UUID,
    name VARCHAR,
    email VARCHAR,
    avatar TEXT,
    bio TEXT,
    college_name VARCHAR,
    course VARCHAR,
    branch VARCHAR,
    standard VARCHAR,
    semester VARCHAR,
    interests TEXT[],
    learning_goals TEXT,
    target_career VARCHAR,
    skill_level VARCHAR,
    github_username VARCHAR,
    relationship_status TEXT,
    pending_request_id UUID,
    created_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        p.id,
        p.name,
        CASE
            WHEN p.id = auth.uid() OR public.are_friends(auth.uid(), p.id) THEN p.email
            ELSE ''::VARCHAR
        END AS email,
        p.avatar,
        p.bio,
        p.college_name,
        p.course,
        p.branch,
        p.standard,
        p.semester,
        p.interests,
        p.learning_goals,
        p.target_career,
        p.skill_level,
        p.github_username,
        CASE
            WHEN p.id = auth.uid() THEN 'self'
            WHEN public.are_friends(auth.uid(), p.id) THEN 'connected'
            WHEN EXISTS (
                SELECT 1 FROM public.friend_requests fr
                WHERE fr.sender_id = auth.uid() AND fr.receiver_id = p.id AND fr.status = 'pending'
            ) THEN 'request_sent'
            WHEN EXISTS (
                SELECT 1 FROM public.friend_requests fr
                WHERE fr.sender_id = p.id AND fr.receiver_id = auth.uid() AND fr.status = 'pending'
            ) THEN 'incoming_request'
            ELSE 'none'
        END AS relationship_status,
        (
            SELECT fr.id FROM public.friend_requests fr
            WHERE fr.status = 'pending'
              AND (
                  (fr.sender_id = auth.uid() AND fr.receiver_id = p.id)
                  OR (fr.sender_id = p.id AND fr.receiver_id = auth.uid())
              )
            ORDER BY fr.created_at DESC
            LIMIT 1
        ) AS pending_request_id,
        p.created_at
    FROM public.profiles p
    WHERE auth.uid() IS NOT NULL
      AND p.id = target_user_id;
$$;

-- Send a friend request
CREATE OR REPLACE FUNCTION public.send_friend_request(target_user_id UUID, req_message TEXT DEFAULT '')
RETURNS public.friend_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    caller_id UUID := auth.uid();
    caller_name TEXT;
    new_req public.friend_requests;
BEGIN
    IF caller_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;
    IF target_user_id IS NULL OR target_user_id = caller_id THEN
        RAISE EXCEPTION 'You cannot send a friend request to yourself';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = target_user_id) THEN
        RAISE EXCEPTION 'Student profile not found';
    END IF;
    IF public.are_friends(caller_id, target_user_id) THEN
        RAISE EXCEPTION 'You are already connected with this student';
    END IF;
    IF EXISTS (
        SELECT 1 FROM public.friend_requests
        WHERE sender_id = caller_id AND receiver_id = target_user_id AND status = 'pending'
    ) THEN
        RAISE EXCEPTION 'Friend request already sent';
    END IF;
    IF EXISTS (
        SELECT 1 FROM public.friend_requests
        WHERE sender_id = target_user_id AND receiver_id = caller_id AND status = 'pending'
    ) THEN
        RAISE EXCEPTION 'This student has already sent you a request. Please accept or reject it.';
    END IF;

    INSERT INTO public.friend_requests (sender_id, receiver_id, status, message)
    VALUES (caller_id, target_user_id, 'pending', COALESCE(trim(req_message), ''))
    RETURNING * INTO new_req;

    SELECT name INTO caller_name FROM public.profiles WHERE id = caller_id;

    INSERT INTO public.notifications (user_id, actor_id, type, title, message, link, metadata)
    VALUES (
        target_user_id,
        caller_id,
        'friend_request',
        'New Friend Request',
        COALESCE(caller_name, 'A student') || ' sent you a connection request.',
        '/friends?tab=requests',
        jsonb_build_object('request_id', new_req.id, 'sender_id', caller_id)
    );

    RETURN new_req;
END;
$$;

-- Accept a friend request
CREATE OR REPLACE FUNCTION public.accept_friend_request(request_id UUID)
RETURNS public.friendships
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    caller_id UUID := auth.uid();
    req_row public.friend_requests;
    caller_name TEXT;
    friendship_row public.friendships;
BEGIN
    IF caller_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    SELECT * INTO req_row
    FROM public.friend_requests
    WHERE id = request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Friend request not found';
    END IF;
    IF req_row.receiver_id <> caller_id THEN
        RAISE EXCEPTION 'Only the recipient can accept this friend request';
    END IF;
    IF req_row.status <> 'pending' THEN
        RAISE EXCEPTION 'This friend request is no longer pending';
    END IF;

    UPDATE public.friend_requests
    SET status = 'accepted', updated_at = now()
    WHERE id = request_id;

    -- Also clean up any stray reverse pending request if present
    UPDATE public.friend_requests
    SET status = 'accepted', updated_at = now()
    WHERE sender_id = caller_id AND receiver_id = req_row.sender_id AND status = 'pending';

    INSERT INTO public.friendships (user_id_1, user_id_2)
    VALUES (LEAST(req_row.sender_id, req_row.receiver_id), GREATEST(req_row.sender_id, req_row.receiver_id))
    ON CONFLICT (user_id_1, user_id_2) DO UPDATE SET created_at = public.friendships.created_at
    RETURNING * INTO friendship_row;

    SELECT name INTO caller_name FROM public.profiles WHERE id = caller_id;

    INSERT INTO public.notifications (user_id, actor_id, type, title, message, link, metadata)
    VALUES (
        req_row.sender_id,
        caller_id,
        'friend_accepted',
        'Friend Request Accepted',
        COALESCE(caller_name, 'A student') || ' accepted your connection request. You can now share academic files!',
        '/friends?tab=friends',
        jsonb_build_object('friend_id', caller_id)
    );

    RETURN friendship_row;
END;
$$;

-- Reject a friend request
CREATE OR REPLACE FUNCTION public.reject_friend_request(request_id UUID)
RETURNS public.friend_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    caller_id UUID := auth.uid();
    req_row public.friend_requests;
BEGIN
    IF caller_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    SELECT * INTO req_row
    FROM public.friend_requests
    WHERE id = request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Friend request not found';
    END IF;
    IF req_row.receiver_id <> caller_id THEN
        RAISE EXCEPTION 'Only the recipient can reject this friend request';
    END IF;
    IF req_row.status <> 'pending' THEN
        RAISE EXCEPTION 'This friend request is no longer pending';
    END IF;

    UPDATE public.friend_requests
    SET status = 'rejected', updated_at = now()
    WHERE id = request_id
    RETURNING * INTO req_row;

    RETURN req_row;
END;
$$;

-- Remove a friendship AND immediately revoke all shared file permissions both ways
CREATE OR REPLACE FUNCTION public.remove_friendship(friend_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    caller_id UUID := auth.uid();
    deleted_count INTEGER;
BEGIN
    IF caller_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;
    IF friend_user_id IS NULL OR friend_user_id = caller_id THEN
        RAISE EXCEPTION 'Invalid friend user ID';
    END IF;

    DELETE FROM public.friendships
    WHERE user_id_1 = LEAST(caller_id, friend_user_id)
      AND user_id_2 = GREATEST(caller_id, friend_user_id);
    GET DIAGNOSTICS deleted_count = ROW_COUNT;

    IF deleted_count = 0 THEN
        RAISE EXCEPTION 'Connection not found';
    END IF;

    -- Immediately revoke all explicit file shares in both directions
    DELETE FROM public.file_shares
    WHERE (shared_by_user_id = caller_id AND shared_with_user_id = friend_user_id)
       OR (shared_by_user_id = friend_user_id AND shared_with_user_id = caller_id);

    -- Remove accepted request records so future reconnection is clean
    DELETE FROM public.friend_requests
    WHERE status = 'accepted'
      AND (
          (sender_id = caller_id AND receiver_id = friend_user_id)
          OR (sender_id = friend_user_id AND receiver_id = caller_id)
      );

    RETURN true;
END;
$$;

-- Update file sharing permissions atomically with notifications
CREATE OR REPLACE FUNCTION public.update_file_sharing(
    target_file_id UUID,
    new_visibility TEXT,
    recipient_ids UUID[] DEFAULT '{}'
)
RETURNS public.academic_files
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    caller_id UUID := auth.uid();
    caller_name TEXT;
    file_row public.academic_files;
    old_visibility TEXT;
    old_recipients UUID[];
    valid_recipients UUID[];
    added_uid UUID;
    removed_uid UUID;
BEGIN
    IF caller_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;
    IF new_visibility NOT IN ('private', 'selected', 'friends') THEN
        RAISE EXCEPTION 'Invalid visibility setting';
    END IF;

    SELECT * INTO file_row
    FROM public.academic_files
    WHERE id = target_file_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Academic file not found';
    END IF;
    IF file_row.owner_id <> caller_id THEN
        RAISE EXCEPTION 'Only the file owner can change sharing permissions';
    END IF;

    old_visibility := file_row.visibility;
    SELECT COALESCE(array_agg(shared_with_user_id), '{}') INTO old_recipients
    FROM public.file_shares
    WHERE file_id = target_file_id;

    SELECT name INTO caller_name FROM public.profiles WHERE id = caller_id;

    -- Update visibility on the file row
    UPDATE public.academic_files
    SET visibility = new_visibility, updated_at = now()
    WHERE id = target_file_id
    RETURNING * INTO file_row;

    IF new_visibility = 'private' THEN
        DELETE FROM public.file_shares WHERE file_id = target_file_id;
        -- Notify previously shared friends that access was revoked
        FOREACH removed_uid IN ARRAY old_recipients LOOP
            INSERT INTO public.notifications (user_id, actor_id, type, title, message, link, metadata)
            VALUES (
                removed_uid, caller_id, 'file_revoked', 'File Access Revoked',
                COALESCE(caller_name, 'A student') || ' revoked access to "' || file_row.title || '".',
                '/shared-files',
                jsonb_build_object('file_id', target_file_id)
            );
        END LOOP;

    ELSIF new_visibility = 'selected' THEN
        -- Only allow sharing with accepted friends!
        SELECT COALESCE(array_agg(DISTINCT uid), '{}') INTO valid_recipients
        FROM unnest(COALESCE(recipient_ids, '{}')) AS uid
        WHERE uid <> caller_id
          AND public.are_friends(caller_id, uid);

        -- Remove shares not in new list
        FOR removed_uid IN
            SELECT shared_with_user_id FROM public.file_shares
            WHERE file_id = target_file_id
              AND NOT (shared_with_user_id = ANY(valid_recipients))
        LOOP
            DELETE FROM public.file_shares
            WHERE file_id = target_file_id AND shared_with_user_id = removed_uid;

            INSERT INTO public.notifications (user_id, actor_id, type, title, message, link, metadata)
            VALUES (
                removed_uid, caller_id, 'file_revoked', 'File Access Revoked',
                COALESCE(caller_name, 'A student') || ' revoked access to "' || file_row.title || '".',
                '/shared-files',
                jsonb_build_object('file_id', target_file_id)
            );
        END LOOP;

        -- Insert newly added shares
        FOREACH added_uid IN ARRAY valid_recipients LOOP
            IF NOT (added_uid = ANY(old_recipients)) THEN
                INSERT INTO public.file_shares (file_id, shared_by_user_id, shared_with_user_id)
                VALUES (target_file_id, caller_id, added_uid)
                ON CONFLICT (file_id, shared_with_user_id) DO NOTHING;

                INSERT INTO public.notifications (user_id, actor_id, type, title, message, link, metadata)
                VALUES (
                    added_uid, caller_id, 'file_shared', 'New Shared Academic File',
                    COALESCE(caller_name, 'A friend') || ' shared "' || file_row.title || '" with you.',
                    '/shared-files?tab=shared-with-me',
                    jsonb_build_object('file_id', target_file_id)
                );
            END IF;
        END LOOP;

    ELSIF new_visibility = 'friends' THEN
        -- Clear individual share overrides (all accepted friends now have access)
        DELETE FROM public.file_shares WHERE file_id = target_file_id;
        -- Notify accepted friends only when transitioning into friends-wide visibility
        IF old_visibility <> 'friends' THEN
            FOR added_uid IN
                SELECT CASE WHEN user_id_1 = caller_id THEN user_id_2 ELSE user_id_1 END
                FROM public.friendships
                WHERE user_id_1 = caller_id OR user_id_2 = caller_id
            LOOP
                IF NOT (added_uid = ANY(old_recipients)) THEN
                    INSERT INTO public.notifications (user_id, actor_id, type, title, message, link, metadata)
                    VALUES (
                        added_uid, caller_id, 'file_shared', 'New Shared Academic File',
                        COALESCE(caller_name, 'A friend') || ' shared "' || file_row.title || '" with all friends.',
                        '/shared-files?tab=shared-with-me',
                        jsonb_build_object('file_id', target_file_id)
                    );
                END IF;
            END LOOP;
        END IF;
    END IF;

    RETURN file_row;
END;
$$;

-- Revoke a single friend's access to a file
CREATE OR REPLACE FUNCTION public.revoke_file_share(target_file_id UUID, target_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    caller_id UUID := auth.uid();
    caller_name TEXT;
    file_title TEXT;
    deleted_count INTEGER;
BEGIN
    IF caller_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    SELECT title INTO file_title
    FROM public.academic_files
    WHERE id = target_file_id AND owner_id = caller_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'File not found or permission denied';
    END IF;

    DELETE FROM public.file_shares
    WHERE file_id = target_file_id AND shared_with_user_id = target_user_id;
    GET DIAGNOSTICS deleted_count = ROW_COUNT;

    IF deleted_count > 0 THEN
        SELECT name INTO caller_name FROM public.profiles WHERE id = caller_id;
        INSERT INTO public.notifications (user_id, actor_id, type, title, message, link, metadata)
        VALUES (
            target_user_id, caller_id, 'file_revoked', 'File Access Revoked',
            COALESCE(caller_name, 'A student') || ' revoked access to "' || file_title || '".',
            '/shared-files',
            jsonb_build_object('file_id', target_file_id)
        );
    END IF;

    RETURN deleted_count > 0;
END;
$$;

-- ────────────────────────────────────────────────────────────────────────────
-- 10. ENABLE ROW LEVEL SECURITY & CREATE POLICIES
-- ────────────────────────────────────────────────────────────────────────────

-- profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "profiles_select_authenticated" ON public.profiles;
CREATE POLICY "profiles_select_authenticated" ON public.profiles
    FOR SELECT TO authenticated
    USING (
        id = auth.uid()
        OR public.are_friends(auth.uid(), id)
        OR is_profile_discoverable = true
    );

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles
    FOR INSERT TO authenticated
    WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
    FOR UPDATE TO authenticated
    USING (id = auth.uid())
    WITH CHECK (id = auth.uid());

-- friend_requests
ALTER TABLE public.friend_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "friend_requests_select_participant" ON public.friend_requests;
CREATE POLICY "friend_requests_select_participant" ON public.friend_requests
    FOR SELECT TO authenticated
    USING (sender_id = auth.uid() OR receiver_id = auth.uid());

DROP POLICY IF EXISTS "friend_requests_insert_sender" ON public.friend_requests;
CREATE POLICY "friend_requests_insert_sender" ON public.friend_requests
    FOR INSERT TO authenticated
    WITH CHECK (sender_id = auth.uid() AND receiver_id <> auth.uid() AND status = 'pending');

DROP POLICY IF EXISTS "friend_requests_delete_sender_pending" ON public.friend_requests;
CREATE POLICY "friend_requests_delete_sender_pending" ON public.friend_requests
    FOR DELETE TO authenticated
    USING (sender_id = auth.uid() AND status = 'pending');

-- friendships
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "friendships_select_participant" ON public.friendships;
CREATE POLICY "friendships_select_participant" ON public.friendships
    FOR SELECT TO authenticated
    USING (user_id_1 = auth.uid() OR user_id_2 = auth.uid());

DROP POLICY IF EXISTS "friendships_delete_participant" ON public.friendships;
CREATE POLICY "friendships_delete_participant" ON public.friendships
    FOR DELETE TO authenticated
    USING (user_id_1 = auth.uid() OR user_id_2 = auth.uid());

-- courses
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "courses_all_own" ON public.courses;
CREATE POLICY "courses_all_own" ON public.courses
    FOR ALL TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- notes
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "notes_all_own" ON public.notes;
CREATE POLICY "notes_all_own" ON public.notes
    FOR ALL TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- study_tasks
ALTER TABLE public.study_tasks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "study_tasks_all_own" ON public.study_tasks;
CREATE POLICY "study_tasks_all_own" ON public.study_tasks
    FOR ALL TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- exams
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "exams_all_own" ON public.exams;
CREATE POLICY "exams_all_own" ON public.exams
    FOR ALL TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- study_sessions
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "study_sessions_all_own" ON public.study_sessions;
CREATE POLICY "study_sessions_all_own" ON public.study_sessions
    FOR ALL TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- academic_files
ALTER TABLE public.academic_files ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "academic_files_select_authorized" ON public.academic_files;
CREATE POLICY "academic_files_select_authorized" ON public.academic_files
    FOR SELECT TO authenticated
    USING (
        owner_id = auth.uid()
        OR public.can_access_academic_file(id, auth.uid())
    );

DROP POLICY IF EXISTS "academic_files_insert_own" ON public.academic_files;
CREATE POLICY "academic_files_insert_own" ON public.academic_files
    FOR INSERT TO authenticated
    WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "academic_files_update_own" ON public.academic_files;
CREATE POLICY "academic_files_update_own" ON public.academic_files
    FOR UPDATE TO authenticated
    USING (owner_id = auth.uid())
    WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "academic_files_delete_own" ON public.academic_files;
CREATE POLICY "academic_files_delete_own" ON public.academic_files
    FOR DELETE TO authenticated
    USING (owner_id = auth.uid());

-- file_shares
ALTER TABLE public.file_shares ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "file_shares_select_owner_or_recipient" ON public.file_shares;
CREATE POLICY "file_shares_select_owner_or_recipient" ON public.file_shares
    FOR SELECT TO authenticated
    USING (
        shared_by_user_id = auth.uid()
        OR (
            shared_with_user_id = auth.uid()
            AND public.are_friends(shared_by_user_id, auth.uid())
        )
    );

DROP POLICY IF EXISTS "file_shares_insert_owner_to_friend" ON public.file_shares;
CREATE POLICY "file_shares_insert_owner_to_friend" ON public.file_shares
    FOR INSERT TO authenticated
    WITH CHECK (
        shared_by_user_id = auth.uid()
        AND public.is_file_owner(file_id, auth.uid())
        AND public.are_friends(auth.uid(), shared_with_user_id)
    );

DROP POLICY IF EXISTS "file_shares_delete_owner" ON public.file_shares;
CREATE POLICY "file_shares_delete_owner" ON public.file_shares
    FOR DELETE TO authenticated
    USING (
        shared_by_user_id = auth.uid()
        AND public.is_file_owner(file_id, auth.uid())
    );

-- notifications
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own" ON public.notifications
    FOR SELECT TO authenticated
    USING (user_id = auth.uid());

DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;
CREATE POLICY "notifications_update_own" ON public.notifications
    FOR UPDATE TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "notifications_delete_own" ON public.notifications;
CREATE POLICY "notifications_delete_own" ON public.notifications
    FOR DELETE TO authenticated
    USING (user_id = auth.uid());

-- Legacy tables RLS (strict per-user isolation; safely ensures user_id/owner_id columns exist first)
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS owner_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.ai_chats ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.images ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "projects_all_own" ON public.projects;
CREATE POLICY "projects_all_own" ON public.projects
    FOR ALL TO authenticated
    USING (owner_id = auth.uid())
    WITH CHECK (owner_id = auth.uid());

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "documents_all_own" ON public.documents;
CREATE POLICY "documents_all_own" ON public.documents
    FOR ALL TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

ALTER TABLE public.ai_chats ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "ai_chats_all_own" ON public.ai_chats;
CREATE POLICY "ai_chats_all_own" ON public.ai_chats
    FOR ALL TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

ALTER TABLE public.images ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "images_all_own" ON public.images;
CREATE POLICY "images_all_own" ON public.images
    FOR ALL TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- ────────────────────────────────────────────────────────────────────────────
-- 11. PRIVATE STORAGE BUCKET & RLS POLICIES FOR ACADEMIC FILES
-- ────────────────────────────────────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'academic-files',
    'academic-files',
    false,
    26214400, -- 25 MB max
    ARRAY[
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'text/plain',
        'text/csv',
        'text/markdown',
        'application/zip',
        'image/jpeg',
        'image/png',
        'image/webp'
    ]
)
ON CONFLICT (id) DO UPDATE SET
    public = false,
    file_size_limit = 26214400;

DROP POLICY IF EXISTS "academic_files_storage_select" ON storage.objects;
CREATE POLICY "academic_files_storage_select" ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'academic-files'
        AND (
            (storage.foldername(name))[1] = auth.uid()::text
            OR public.can_access_storage_object(name, auth.uid())
        )
    );

DROP POLICY IF EXISTS "academic_files_storage_insert" ON storage.objects;
CREATE POLICY "academic_files_storage_insert" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'academic-files'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "academic_files_storage_update" ON storage.objects;
CREATE POLICY "academic_files_storage_update" ON storage.objects
    FOR UPDATE TO authenticated
    USING (
        bucket_id = 'academic-files'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "academic_files_storage_delete" ON storage.objects;
CREATE POLICY "academic_files_storage_delete" ON storage.objects
    FOR DELETE TO authenticated
    USING (
        bucket_id = 'academic-files'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

-- Grant RPC execute rights to authenticated users only
REVOKE ALL ON FUNCTION public.are_friends(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.are_friends(UUID, UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.is_file_owner(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_file_owner(UUID, UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.can_access_academic_file(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_access_academic_file(UUID, UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.can_access_storage_object(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_access_storage_object(TEXT, UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.search_students(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_students(TEXT) TO authenticated;
REVOKE ALL ON FUNCTION public.get_student_profile(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_student_profile(UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.send_friend_request(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.send_friend_request(UUID, TEXT) TO authenticated;
REVOKE ALL ON FUNCTION public.accept_friend_request(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_friend_request(UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.reject_friend_request(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reject_friend_request(UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.remove_friendship(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.remove_friendship(UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.update_file_sharing(UUID, TEXT, UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_file_sharing(UUID, TEXT, UUID[]) TO authenticated;
REVOKE ALL ON FUNCTION public.revoke_file_share(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.revoke_file_share(UUID, UUID) TO authenticated;

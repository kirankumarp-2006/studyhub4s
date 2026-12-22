-- ============================================================================
-- StudyHub AI â€” Complete Supabase / PostgreSQL Migration (001)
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

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 1. PROFILES TABLE (public academic profile synced with auth.users)
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 2. FRIEND REQUESTS TABLE
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 3. FRIENDSHIPS TABLE (normalized: user_id_1 < user_id_2)
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 4. COURSES, NOTES, STUDY TASKS, EXAMS, STUDY SESSIONS
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 5. ACADEMIC FILES & FILE SHARES (Secure Sharing System)
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 6. NOTIFICATIONS TABLE
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 7. LEGACY EXISTING TABLES (ensure exist with proper user isolation)
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 8. SECURITY-DEFINER HELPER FUNCTIONS (prevent RLS recursion)
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 9. ATOMIC RPC FUNCTIONS (validation + notifications + access revocation)
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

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

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 10. ENABLE ROW LEVEL SECURITY & CREATE POLICIES
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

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

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 11. PRIVATE STORAGE BUCKET & RLS POLICIES FOR ACADEMIC FILES
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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


-- ============================================================================
-- StudyHub AI â€” Innovation Migration (002)
-- Features:
--   1. StudyVerse Gamification (server-side anti-cheat XP, levels, streaks,
--      3D achievement badges, XP activity log, friends leaderboard RPC)
--   2. Virtual Study Rooms (private/friends rooms, members, shared Pomodoro
--      timer, shared goal, room resources)
--   3. Skill Roadmaps (skills, topics, target dates, completion tracking)
--   4. Smart Exam Prep (quiz_attempts, weak-topic analytics)
--   5. Campus Resource Hub (bookmarks, ratings/reviews, content reports)
--   6. AI Document Assistant (grounded document Q&A history)
--
-- Security note:
--   Users CANNOT directly UPDATE/INSERT their own XP, level, streaks, or
--   badges. All rewards are granted strictly by SECURITY DEFINER RPCs and
--   database triggers tied to real academic activity with idempotent keys.
--
-- Run AFTER 001_studyhub_complete_migration.sql in Supabase SQL Editor.
-- ============================================================================

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 1. STUDYVERSE GAMIFICATION
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
CREATE TABLE IF NOT EXISTS public.user_gamification (
    user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
    level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
    current_streak INTEGER NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
    longest_streak INTEGER NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
    weekly_xp INTEGER NOT NULL DEFAULT 0 CHECK (weekly_xp >= 0),
    weekly_goal_xp INTEGER NOT NULL DEFAULT 300 CHECK (weekly_goal_xp >= 50 AND weekly_goal_xp <= 10000),
    week_start_date DATE NOT NULL DEFAULT date_trunc('week', CURRENT_DATE)::date,
    last_study_date DATE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.xp_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    event_key TEXT NOT NULL UNIQUE, -- idempotency key prevents duplicate farming
    action_type VARCHAR(50) NOT NULL,
    description VARCHAR(200) NOT NULL,
    xp_amount INTEGER NOT NULL CHECK (xp_amount > 0 AND xp_amount <= 500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_xp_events_user ON public.xp_events (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.achievements (
    id VARCHAR(60) PRIMARY KEY,
    title VARCHAR(100) NOT NULL,
    description VARCHAR(220) NOT NULL,
    icon VARCHAR(40) NOT NULL DEFAULT 'award',
    rarity VARCHAR(20) NOT NULL DEFAULT 'common' CHECK (rarity IN ('common', 'rare', 'epic', 'legendary')),
    xp_bonus INTEGER NOT NULL DEFAULT 0,
    criteria_type VARCHAR(50) NOT NULL,
    criteria_threshold INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS public.user_achievements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    achievement_id VARCHAR(60) NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
    unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_user_achievement UNIQUE (user_id, achievement_id)
);

-- Seed Achievement Badges (idempotent)
INSERT INTO public.achievements (id, title, description, icon, rarity, xp_bonus, criteria_type, criteria_threshold)
VALUES
    ('first_task',      'Task Starter',        'Complete your very first study task.',            'check',   'common',    25,  'tasks_completed', 1),
    ('task_master_10',  'Task Crusher',        'Complete 10 academic tasks.',                     'target',  'rare',      75,  'tasks_completed', 10),
    ('streak_3',        'Spark Ignited',       'Maintain a 3-day study streak.',                  'flame',   'common',    40,  'streak',          3),
    ('streak_7',        'Week Warrior',        'Maintain a 7-day study streak.',                  'zap',     'epic',      120, 'streak',          7),
    ('level_5',         'Scholar Ascendant',   'Reach StudyVerse Level 5.',                       'crown',   'rare',      100, 'level',           5),
    ('first_note',      'Knowledge Keeper',    'Create your first study note.',                   'book',    'common',    20,  'notes_created',   1),
    ('first_share',     'Peer Collaborator',   'Upload an academic file to StudyHub.',            'share',   'common',    30,  'files_uploaded',  1),
    ('first_friend',    'Connected Scholar',   'Connect with your first study friend.',           'users',   'common',    30,  'friends_count',   1),
    ('quiz_ace',        'Quiz Strategist',     'Score 80% or higher on a practice quiz.',         'trophy',  'rare',      80,  'quiz_high_score', 1),
    ('roadmap_5',       'Skill Builder',       'Complete 5 topics in your Skill Roadmap.',        'compass', 'epic',      90,  'topics_done',     5),
    ('room_host',       'Study Captain',       'Host or join a Virtual Study Room.',              'radio',   'rare',      50,  'rooms_joined',    1)
ON CONFLICT (id) DO NOTHING;

-- Internal SECURITY DEFINER helper to award XP + update streak + check badges
CREATE OR REPLACE FUNCTION public.award_xp_internal(
    p_user_id UUID,
    p_event_key TEXT,
    p_action_type VARCHAR,
    p_description VARCHAR,
    p_xp INTEGER
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    g_row public.user_gamification;
    v_today DATE := CURRENT_DATE;
    v_week_start DATE := date_trunc('week', CURRENT_DATE)::date;
    v_new_streak INTEGER;
    v_new_weekly INTEGER;
    v_new_xp INTEGER;
    v_new_level INTEGER;
    v_ach RECORD;
    v_val INTEGER;
BEGIN
    IF p_user_id IS NULL OR p_xp <= 0 THEN
        RETURN false;
    END IF;

    -- Idempotency check: skip if this exact event was already rewarded
    INSERT INTO public.xp_events (user_id, event_key, action_type, description, xp_amount)
    VALUES (p_user_id, p_event_key, p_action_type, p_description, p_xp)
    ON CONFLICT (event_key) DO NOTHING;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    INSERT INTO public.user_gamification (user_id)
    VALUES (p_user_id)
    ON CONFLICT (user_id) DO NOTHING;

    SELECT * INTO g_row FROM public.user_gamification WHERE user_id = p_user_id FOR UPDATE;

    -- Streak calculation
    IF g_row.last_study_date IS NULL THEN
        v_new_streak := 1;
    ELSIF g_row.last_study_date = v_today THEN
        v_new_streak := GREATEST(g_row.current_streak, 1);
    ELSIF g_row.last_study_date = v_today - 1 THEN
        v_new_streak := g_row.current_streak + 1;
    ELSE
        v_new_streak := 1;
    END IF;

    -- Weekly XP reset on new week
    IF g_row.week_start_date < v_week_start THEN
        v_new_weekly := p_xp;
    ELSE
        v_new_weekly := g_row.weekly_xp + p_xp;
    END IF;

    v_new_xp := g_row.xp + p_xp;
    v_new_level := GREATEST(1, floor(v_new_xp / 200)::int + 1);

    UPDATE public.user_gamification
    SET xp = v_new_xp,
        level = v_new_level,
        current_streak = v_new_streak,
        longest_streak = GREATEST(g_row.longest_streak, v_new_streak),
        weekly_xp = v_new_weekly,
        week_start_date = v_week_start,
        last_study_date = v_today,
        updated_at = now()
    WHERE user_id = p_user_id;

    -- Evaluate badges
    FOR v_ach IN SELECT * FROM public.achievements LOOP
        IF EXISTS (SELECT 1 FROM public.user_achievements WHERE user_id = p_user_id AND achievement_id = v_ach.id) THEN
            CONTINUE;
        END IF;

        v_val := 0;
        CASE v_ach.criteria_type
            WHEN 'tasks_completed' THEN
                SELECT count(*)::int INTO v_val FROM public.study_tasks WHERE user_id = p_user_id AND status = 'Completed';
            WHEN 'streak' THEN
                v_val := v_new_streak;
            WHEN 'level' THEN
                v_val := v_new_level;
            WHEN 'notes_created' THEN
                SELECT count(*)::int INTO v_val FROM public.notes WHERE user_id = p_user_id;
            WHEN 'files_uploaded' THEN
                SELECT count(*)::int INTO v_val FROM public.academic_files WHERE owner_id = p_user_id;
            WHEN 'friends_count' THEN
                SELECT count(*)::int INTO v_val FROM public.friendships WHERE user_id_1 = p_user_id OR user_id_2 = p_user_id;
            WHEN 'quiz_high_score' THEN
                SELECT count(*)::int INTO v_val FROM public.xp_events WHERE user_id = p_user_id AND action_type = 'quiz_ace';
            WHEN 'topics_done' THEN
                SELECT count(*)::int INTO v_val FROM public.xp_events WHERE user_id = p_user_id AND action_type = 'topic_completed';
            WHEN 'rooms_joined' THEN
                SELECT count(*)::int INTO v_val FROM public.xp_events WHERE user_id = p_user_id AND action_type = 'room_joined';
            ELSE
                v_val := 0;
        END CASE;

        IF v_val >= v_ach.criteria_threshold THEN
            INSERT INTO public.user_achievements (user_id, achievement_id)
            VALUES (p_user_id, v_ach.id)
            ON CONFLICT (user_id, achievement_id) DO NOTHING;

            INSERT INTO public.notifications (user_id, type, title, message, link, metadata)
            VALUES (
                p_user_id,
                'system',
                'Achievement Unlocked: ' || v_ach.title,
                v_ach.description,
                '/studyverse',
                jsonb_build_object('achievement_id', v_ach.id, 'rarity', v_ach.rarity)
            );
        END IF;
    END LOOP;

    RETURN true;
END;
$$;

-- Trigger: award XP when a study_task transitions to Completed
CREATE OR REPLACE FUNCTION public.trg_fn_task_xp()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NEW.status = 'Completed' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'Completed') THEN
        PERFORM public.award_xp_internal(NEW.user_id, 'task_' || NEW.id, 'task_completed', 'Completed task: ' || left(NEW.title, 80), 25);
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_task_completed_xp ON public.study_tasks;
CREATE TRIGGER trg_task_completed_xp AFTER INSERT OR UPDATE ON public.study_tasks FOR EACH ROW EXECUTE FUNCTION public.trg_fn_task_xp();

-- Trigger: award XP on note creation
CREATE OR REPLACE FUNCTION public.trg_fn_note_xp()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    PERFORM public.award_xp_internal(NEW.user_id, 'note_' || NEW.id, 'note_created', 'Created note: ' || left(NEW.title, 80), 15);
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_note_created_xp ON public.notes;
CREATE TRIGGER trg_note_created_xp AFTER INSERT ON public.notes FOR EACH ROW EXECUTE FUNCTION public.trg_fn_note_xp();

-- Trigger: award XP on study session completion
CREATE OR REPLACE FUNCTION public.trg_fn_session_xp()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NEW.completed = true AND (TG_OP = 'INSERT' OR COALESCE(OLD.completed, false) = false) THEN
        PERFORM public.award_xp_internal(NEW.user_id, 'session_' || NEW.id, 'session_completed', 'Completed study session: ' || left(NEW.title, 80), 30);
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_session_completed_xp ON public.study_sessions;
CREATE TRIGGER trg_session_completed_xp AFTER INSERT OR UPDATE ON public.study_sessions FOR EACH ROW EXECUTE FUNCTION public.trg_fn_session_xp();

-- Trigger: award XP on academic file upload
CREATE OR REPLACE FUNCTION public.trg_fn_file_xp()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    PERFORM public.award_xp_internal(NEW.owner_id, 'file_' || NEW.id, 'file_uploaded', 'Uploaded resource: ' || left(NEW.title, 80), 20);
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_file_uploaded_xp ON public.academic_files;
CREATE TRIGGER trg_file_uploaded_xp AFTER INSERT ON public.academic_files FOR EACH ROW EXECUTE FUNCTION public.trg_fn_file_xp();

-- Trigger: award XP when a friendship is formed
CREATE OR REPLACE FUNCTION public.trg_fn_friendship_xp()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    PERFORM public.award_xp_internal(NEW.user_id_1, 'friend_' || NEW.id || '_' || NEW.user_id_1, 'friend_added', 'Connected with a study peer', 20);
    PERFORM public.award_xp_internal(NEW.user_id_2, 'friend_' || NEW.id || '_' || NEW.user_id_2, 'friend_added', 'Connected with a study peer', 20);
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_friendship_xp ON public.friendships;
CREATE TRIGGER trg_friendship_xp AFTER INSERT ON public.friendships FOR EACH ROW EXECUTE FUNCTION public.trg_fn_friendship_xp();

-- Safe RPC: allow user to update ONLY their weekly_goal_xp (not xp/level/streak!)
CREATE OR REPLACE FUNCTION public.set_weekly_xp_goal(new_goal INTEGER)
RETURNS public.user_gamification
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_row public.user_gamification;
BEGIN
    IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
    IF new_goal < 50 OR new_goal > 10000 THEN RAISE EXCEPTION 'Goal must be between 50 and 10000 XP'; END IF;
    INSERT INTO public.user_gamification (user_id, weekly_goal_xp)
    VALUES (v_uid, new_goal)
    ON CONFLICT (user_id) DO UPDATE SET weekly_goal_xp = new_goal, updated_at = now()
    RETURNING * INTO v_row;
    RETURN v_row;
END;
$$;

-- Safe RPC: friends leaderboard (self + accepted friends only)
CREATE OR REPLACE FUNCTION public.get_friends_leaderboard()
RETURNS TABLE (
    user_id UUID,
    name VARCHAR,
    avatar TEXT,
    course VARCHAR,
    xp INTEGER,
    level INTEGER,
    current_streak INTEGER,
    weekly_xp INTEGER,
    is_me BOOLEAN
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT
        p.id AS user_id,
        p.name,
        p.avatar,
        p.course,
        COALESCE(g.xp, 0) AS xp,
        COALESCE(g.level, 1) AS level,
        COALESCE(g.current_streak, 0) AS current_streak,
        COALESCE(g.weekly_xp, 0) AS weekly_xp,
        (p.id = auth.uid()) AS is_me
    FROM public.profiles p
    LEFT JOIN public.user_gamification g ON g.user_id = p.id
    WHERE auth.uid() IS NOT NULL
      AND (p.id = auth.uid() OR public.are_friends(auth.uid(), p.id))
    ORDER BY COALESCE(g.xp, 0) DESC, p.name ASC
    LIMIT 50;
$$;

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 2. VIRTUAL STUDY ROOMS
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
CREATE TABLE IF NOT EXISTS public.study_rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    host_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title VARCHAR(180) NOT NULL,
    description TEXT DEFAULT '',
    subject VARCHAR(120) DEFAULT 'General',
    shared_goal TEXT DEFAULT '',
    goal_progress INTEGER NOT NULL DEFAULT 0 CHECK (goal_progress >= 0 AND goal_progress <= 100),
    is_private BOOLEAN NOT NULL DEFAULT true,
    timer_duration_seconds INTEGER NOT NULL DEFAULT 1500, -- 25 min Pomodoro
    timer_remaining_seconds INTEGER NOT NULL DEFAULT 1500,
    timer_running BOOLEAN NOT NULL DEFAULT false,
    timer_mode VARCHAR(20) NOT NULL DEFAULT 'focus' CHECK (timer_mode IN ('focus', 'break')),
    timer_updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.study_room_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.study_rooms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL DEFAULT 'member' CHECK (role IN ('host', 'member')),
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('invited', 'active')),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_room_member UNIQUE (room_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.study_room_resources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.study_rooms(id) ON DELETE CASCADE,
    file_id UUID NOT NULL REFERENCES public.academic_files(id) ON DELETE CASCADE,
    shared_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_room_resource UNIQUE (room_id, file_id)
);

CREATE OR REPLACE FUNCTION public.is_room_member(p_room_id UUID, p_user_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.study_room_members
        WHERE room_id = p_room_id AND user_id = p_user_id
    ) OR EXISTS (
        SELECT 1 FROM public.study_rooms
        WHERE id = p_room_id AND host_id = p_user_id
    );
$$;

CREATE OR REPLACE FUNCTION public.trg_fn_room_member_xp()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NEW.status = 'active' THEN
        PERFORM public.award_xp_internal(NEW.user_id, 'room_' || NEW.room_id || '_' || NEW.user_id, 'room_joined', 'Joined a Virtual Study Room', 20);
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_room_member_xp ON public.study_room_members;
CREATE TRIGGER trg_room_member_xp AFTER INSERT OR UPDATE ON public.study_room_members FOR EACH ROW EXECUTE FUNCTION public.trg_fn_room_member_xp();

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 3. SKILL ROADMAPS
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
CREATE TABLE IF NOT EXISTS public.skill_roadmaps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title VARCHAR(180) NOT NULL,
    category VARCHAR(100) DEFAULT 'Computer Science',
    description TEXT DEFAULT '',
    color VARCHAR(30) DEFAULT '#8055F6',
    target_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_skill_roadmaps_user ON public.skill_roadmaps (user_id);

CREATE TABLE IF NOT EXISTS public.skill_topics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    roadmap_id UUID NOT NULL REFERENCES public.skill_roadmaps(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    notes TEXT DEFAULT '',
    is_completed BOOLEAN NOT NULL DEFAULT false,
    order_index INTEGER NOT NULL DEFAULT 0,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_skill_topics_roadmap ON public.skill_topics (roadmap_id, order_index);

CREATE OR REPLACE FUNCTION public.trg_fn_topic_xp()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NEW.is_completed = true AND (TG_OP = 'INSERT' OR COALESCE(OLD.is_completed, false) = false) THEN
        PERFORM public.award_xp_internal(NEW.user_id, 'topic_' || NEW.id, 'topic_completed', 'Mastered skill topic: ' || left(NEW.title, 80), 20);
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_topic_completed_xp ON public.skill_topics;
CREATE TRIGGER trg_topic_completed_xp AFTER INSERT OR UPDATE ON public.skill_topics FOR EACH ROW EXECUTE FUNCTION public.trg_fn_topic_xp();

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 4. SMART EXAM PREP â€” QUIZ ATTEMPTS & WEAK TOPICS
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
CREATE TABLE IF NOT EXISTS public.quiz_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    exam_id UUID REFERENCES public.exams(id) ON DELETE SET NULL,
    subject VARCHAR(120) NOT NULL,
    topic VARCHAR(180) DEFAULT 'General',
    total_questions INTEGER NOT NULL CHECK (total_questions > 0),
    correct_answers INTEGER NOT NULL CHECK (correct_answers >= 0),
    score_pct INTEGER NOT NULL CHECK (score_pct >= 0 AND score_pct <= 100),
    weak_topics TEXT[] DEFAULT '{}',
    questions_json JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user ON public.quiz_attempts (user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.trg_fn_quiz_xp()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    PERFORM public.award_xp_internal(NEW.user_id, 'quiz_' || NEW.id, 'quiz_completed', 'Completed practice quiz: ' || left(NEW.subject, 80), 30);
    IF NEW.score_pct >= 80 THEN
        PERFORM public.award_xp_internal(NEW.user_id, 'quiz_ace_' || NEW.id, 'quiz_ace', 'Scored ' || NEW.score_pct || '% in ' || left(NEW.subject, 60), 40);
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_quiz_attempt_xp ON public.quiz_attempts;
CREATE TRIGGER trg_quiz_attempt_xp AFTER INSERT ON public.quiz_attempts FOR EACH ROW EXECUTE FUNCTION public.trg_fn_quiz_xp();

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 5. CAMPUS RESOURCE HUB (Bookmarks, Ratings/Reviews, Reports)
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
CREATE TABLE IF NOT EXISTS public.resource_metadata (
    file_id UUID PRIMARY KEY REFERENCES public.academic_files(id) ON DELETE CASCADE,
    semester VARCHAR(40) DEFAULT '',
    tags TEXT[] DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.resource_bookmarks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    file_id UUID NOT NULL REFERENCES public.academic_files(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_resource_bookmark UNIQUE (user_id, file_id)
);

CREATE TABLE IF NOT EXISTS public.resource_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_id UUID NOT NULL REFERENCES public.academic_files(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_resource_review UNIQUE (file_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.resource_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_id UUID NOT NULL REFERENCES public.academic_files(id) ON DELETE CASCADE,
    reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    reason VARCHAR(200) NOT NULL,
    details TEXT DEFAULT '',
    status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_resource_report UNIQUE (file_id, reporter_id)
);

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 6. AI DOCUMENT ASSISTANT HISTORY
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
CREATE TABLE IF NOT EXISTS public.document_qa_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    file_id UUID NOT NULL REFERENCES public.academic_files(id) ON DELETE CASCADE,
    mode VARCHAR(40) NOT NULL DEFAULT 'qa',
    prompt TEXT NOT NULL,
    response TEXT NOT NULL,
    grounded BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_doc_qa_file_user ON public.document_qa_history (user_id, file_id, created_at DESC);

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 7. ENABLE ROW LEVEL SECURITY ON ALL NEW TABLES
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
ALTER TABLE public.user_gamification ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "gamification_select_own_or_friend" ON public.user_gamification;
CREATE POLICY "gamification_select_own_or_friend" ON public.user_gamification
    FOR SELECT TO authenticated
    USING (user_id = auth.uid() OR public.are_friends(auth.uid(), user_id));
-- Intentionally NO INSERT/UPDATE/DELETE policies so clients cannot spoof XP!

ALTER TABLE public.xp_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "xp_events_select_own" ON public.xp_events;
CREATE POLICY "xp_events_select_own" ON public.xp_events
    FOR SELECT TO authenticated USING (user_id = auth.uid());

ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "achievements_select_all" ON public.achievements;
CREATE POLICY "achievements_select_all" ON public.achievements
    FOR SELECT TO authenticated USING (true);

ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "user_achievements_select_own_or_friend" ON public.user_achievements;
CREATE POLICY "user_achievements_select_own_or_friend" ON public.user_achievements
    FOR SELECT TO authenticated
    USING (user_id = auth.uid() OR public.are_friends(auth.uid(), user_id));

ALTER TABLE public.study_rooms ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "study_rooms_select_member" ON public.study_rooms;
CREATE POLICY "study_rooms_select_member" ON public.study_rooms
    FOR SELECT TO authenticated
    USING (
        host_id = auth.uid()
        OR public.is_room_member(id, auth.uid())
        OR (NOT is_private AND public.are_friends(auth.uid(), host_id))
    );
DROP POLICY IF EXISTS "study_rooms_insert_host" ON public.study_rooms;
CREATE POLICY "study_rooms_insert_host" ON public.study_rooms
    FOR INSERT TO authenticated WITH CHECK (host_id = auth.uid());
DROP POLICY IF EXISTS "study_rooms_update_member" ON public.study_rooms;
CREATE POLICY "study_rooms_update_member" ON public.study_rooms
    FOR UPDATE TO authenticated
    USING (host_id = auth.uid() OR public.is_room_member(id, auth.uid()));
DROP POLICY IF EXISTS "study_rooms_delete_host" ON public.study_rooms;
CREATE POLICY "study_rooms_delete_host" ON public.study_rooms
    FOR DELETE TO authenticated USING (host_id = auth.uid());

ALTER TABLE public.study_room_members ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "room_members_select_participant" ON public.study_room_members;
CREATE POLICY "room_members_select_participant" ON public.study_room_members
    FOR SELECT TO authenticated
    USING (user_id = auth.uid() OR public.is_room_member(room_id, auth.uid()));
DROP POLICY IF EXISTS "room_members_insert_host_or_self" ON public.study_room_members;
CREATE POLICY "room_members_insert_host_or_self" ON public.study_room_members
    FOR INSERT TO authenticated
    WITH CHECK (
        (user_id = auth.uid() AND EXISTS (
            SELECT 1 FROM public.study_rooms r
            WHERE r.id = room_id AND NOT r.is_private AND public.are_friends(auth.uid(), r.host_id)
        ))
        OR EXISTS (
            SELECT 1 FROM public.study_rooms r
            WHERE r.id = room_id AND r.host_id = auth.uid()
              AND (user_id = auth.uid() OR public.are_friends(auth.uid(), user_id))
        )
    );
DROP POLICY IF EXISTS "room_members_update_self" ON public.study_room_members;
CREATE POLICY "room_members_update_self" ON public.study_room_members
    FOR UPDATE TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "room_members_delete_self_or_host" ON public.study_room_members;
CREATE POLICY "room_members_delete_self_or_host" ON public.study_room_members
    FOR DELETE TO authenticated
    USING (
        user_id = auth.uid()
        OR EXISTS (SELECT 1 FROM public.study_rooms r WHERE r.id = room_id AND r.host_id = auth.uid())
    );

ALTER TABLE public.study_room_resources ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "room_resources_select_member" ON public.study_room_resources;
CREATE POLICY "room_resources_select_member" ON public.study_room_resources
    FOR SELECT TO authenticated
    USING (public.is_room_member(room_id, auth.uid()) AND public.can_access_academic_file(file_id, auth.uid()));
DROP POLICY IF EXISTS "room_resources_insert_member" ON public.study_room_resources;
CREATE POLICY "room_resources_insert_member" ON public.study_room_resources
    FOR INSERT TO authenticated
    WITH CHECK (shared_by = auth.uid() AND public.is_room_member(room_id, auth.uid()) AND public.can_access_academic_file(file_id, auth.uid()));
DROP POLICY IF EXISTS "room_resources_delete_owner" ON public.study_room_resources;
CREATE POLICY "room_resources_delete_owner" ON public.study_room_resources
    FOR DELETE TO authenticated USING (shared_by = auth.uid());

ALTER TABLE public.skill_roadmaps ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "skill_roadmaps_all_own" ON public.skill_roadmaps;
CREATE POLICY "skill_roadmaps_all_own" ON public.skill_roadmaps
    FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

ALTER TABLE public.skill_topics ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "skill_topics_all_own" ON public.skill_topics;
CREATE POLICY "skill_topics_all_own" ON public.skill_topics
    FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "quiz_attempts_all_own" ON public.quiz_attempts;
CREATE POLICY "quiz_attempts_all_own" ON public.quiz_attempts
    FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

ALTER TABLE public.resource_metadata ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "resource_metadata_select_accessible" ON public.resource_metadata;
CREATE POLICY "resource_metadata_select_accessible" ON public.resource_metadata
    FOR SELECT TO authenticated USING (public.can_access_academic_file(file_id, auth.uid()));
DROP POLICY IF EXISTS "resource_metadata_all_owner" ON public.resource_metadata;
CREATE POLICY "resource_metadata_all_owner" ON public.resource_metadata
    FOR ALL TO authenticated USING (public.is_file_owner(file_id, auth.uid())) WITH CHECK (public.is_file_owner(file_id, auth.uid()));

ALTER TABLE public.resource_bookmarks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "resource_bookmarks_all_own" ON public.resource_bookmarks;
CREATE POLICY "resource_bookmarks_all_own" ON public.resource_bookmarks
    FOR ALL TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid() AND public.can_access_academic_file(file_id, auth.uid()));

ALTER TABLE public.resource_reviews ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "resource_reviews_select_accessible" ON public.resource_reviews;
CREATE POLICY "resource_reviews_select_accessible" ON public.resource_reviews
    FOR SELECT TO authenticated USING (public.can_access_academic_file(file_id, auth.uid()));
DROP POLICY IF EXISTS "resource_reviews_insert_accessible" ON public.resource_reviews;
CREATE POLICY "resource_reviews_insert_accessible" ON public.resource_reviews
    FOR INSERT TO authenticated
    WITH CHECK (user_id = auth.uid() AND public.can_access_academic_file(file_id, auth.uid()));
DROP POLICY IF EXISTS "resource_reviews_update_own" ON public.resource_reviews;
CREATE POLICY "resource_reviews_update_own" ON public.resource_reviews
    FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "resource_reviews_delete_own" ON public.resource_reviews;
CREATE POLICY "resource_reviews_delete_own" ON public.resource_reviews
    FOR DELETE TO authenticated USING (user_id = auth.uid());

ALTER TABLE public.resource_reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "resource_reports_insert_own" ON public.resource_reports;
CREATE POLICY "resource_reports_insert_own" ON public.resource_reports
    FOR INSERT TO authenticated
    WITH CHECK (reporter_id = auth.uid() AND public.can_access_academic_file(file_id, auth.uid()));
DROP POLICY IF EXISTS "resource_reports_select_own" ON public.resource_reports;
CREATE POLICY "resource_reports_select_own" ON public.resource_reports
    FOR SELECT TO authenticated USING (reporter_id = auth.uid());

ALTER TABLE public.document_qa_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "doc_qa_all_own" ON public.document_qa_history;
CREATE POLICY "doc_qa_all_own" ON public.document_qa_history
    FOR ALL TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid() AND public.can_access_academic_file(file_id, auth.uid()));

-- RPC grants
REVOKE ALL ON FUNCTION public.award_xp_internal(UUID, TEXT, VARCHAR, VARCHAR, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_weekly_xp_goal(INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_weekly_xp_goal(INTEGER) TO authenticated;
REVOKE ALL ON FUNCTION public.get_friends_leaderboard() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_friends_leaderboard() TO authenticated;
REVOKE ALL ON FUNCTION public.is_room_member(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_room_member(UUID, UUID) TO authenticated;


-- ============================================================================
-- StudyHub AI â€” Database Repair, AI RAG Conversations & Avatars Migration (003)
-- Safe & Idempotent: Never drops tables or deletes existing student data.
-- Run AFTER 001 and 002 in Supabase SQL Editor.
-- ============================================================================

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 1. PROFILES: Add avatar_path for safe old-file cleanup
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS avatar_path TEXT DEFAULT '';

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 2. ACADEMIC FILES: Add RAG indexing status metadata
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
ALTER TABLE public.academic_files
    ADD COLUMN IF NOT EXISTS processing_status VARCHAR(24) NOT NULL DEFAULT 'none'
        CHECK (processing_status IN ('none', 'processing', 'ready', 'no_text', 'error'));

ALTER TABLE public.academic_files
    ADD COLUMN IF NOT EXISTS chunk_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.academic_files
    ADD COLUMN IF NOT EXISTS page_count INTEGER NOT NULL DEFAULT 0;

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 3. DOCUMENT CHUNKS (Page-Aware Retrieval / RAG with Postgres FTS)
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
CREATE TABLE IF NOT EXISTS public.document_chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_id UUID NOT NULL REFERENCES public.academic_files(id) ON DELETE CASCADE,
    chunk_index INTEGER NOT NULL,
    page_number INTEGER,
    content TEXT NOT NULL,
    tsv TSVECTOR GENERATED ALWAYS AS (to_tsvector('english', content)) STORED,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_doc_chunk_index UNIQUE (file_id, chunk_index)
);

CREATE INDEX IF NOT EXISTS idx_doc_chunks_file_id ON public.document_chunks (file_id, chunk_index);
CREATE INDEX IF NOT EXISTS idx_doc_chunks_tsv ON public.document_chunks USING GIN (tsv);

ALTER TABLE public.document_chunks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "doc_chunks_select_authorized" ON public.document_chunks;
CREATE POLICY "doc_chunks_select_authorized" ON public.document_chunks
    FOR SELECT TO authenticated
    USING (public.can_access_academic_file(file_id, auth.uid()));

DROP POLICY IF EXISTS "doc_chunks_insert_authorized" ON public.document_chunks;
CREATE POLICY "doc_chunks_insert_authorized" ON public.document_chunks
    FOR INSERT TO authenticated
    WITH CHECK (public.can_access_academic_file(file_id, auth.uid()));

DROP POLICY IF EXISTS "doc_chunks_delete_authorized" ON public.document_chunks;
CREATE POLICY "doc_chunks_delete_authorized" ON public.document_chunks
    FOR DELETE TO authenticated
    USING (public.is_file_owner(file_id, auth.uid()) OR public.can_access_academic_file(file_id, auth.uid()));

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 4. AI CONVERSATIONS & MESSAGES (Strict Per-User Privacy)
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
CREATE TABLE IF NOT EXISTS public.conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title VARCHAR(180) NOT NULL DEFAULT 'New Conversation',
    category VARCHAR(60) NOT NULL DEFAULT 'Study Q&A',
    file_id UUID REFERENCES public.academic_files(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_conversations_user_updated
    ON public.conversations (user_id, updated_at DESC);

DROP TRIGGER IF EXISTS trg_conversations_updated_at ON public.conversations;
CREATE TRIGGER trg_conversations_updated_at
    BEFORE UPDATE ON public.conversations
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role VARCHAR(16) NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    citations JSONB DEFAULT '[]'::jsonb,
    grounded BOOLEAN,
    model_used VARCHAR(80) DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
    ON public.messages (conversation_id, created_at ASC);

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "conversations_all_own" ON public.conversations;
CREATE POLICY "conversations_all_own" ON public.conversations
    FOR ALL TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "messages_all_own" ON public.messages;
CREATE POLICY "messages_all_own" ON public.messages
    FOR ALL TO authenticated
    USING (
        user_id = auth.uid()
        AND EXISTS (
            SELECT 1 FROM public.conversations c
            WHERE c.id = conversation_id AND c.user_id = auth.uid()
        )
    )
    WITH CHECK (
        user_id = auth.uid()
        AND EXISTS (
            SELECT 1 FROM public.conversations c
            WHERE c.id = conversation_id AND c.user_id = auth.uid()
        )
    );

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 5. SUPABASE STORAGE BUCKET: 'avatars' (Profile Pictures â€” max 5 MB)
-- Public read for displaying student avatars on profiles/friends/rooms;
-- Write/Update/Delete strictly limited to authenticated owner folder <uid>/...
-- Private academic documents remain strictly inside private 'academic-files'.
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'avatars',
    'avatars',
    true,
    5242880, -- 5 MB max
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "avatars_public_select" ON storage.objects;
CREATE POLICY "avatars_public_select" ON storage.objects
    FOR SELECT TO public
    USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "avatars_owner_insert" ON storage.objects;
CREATE POLICY "avatars_owner_insert" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'avatars'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "avatars_owner_update" ON storage.objects;
CREATE POLICY "avatars_owner_update" ON storage.objects
    FOR UPDATE TO authenticated
    USING (
        bucket_id = 'avatars'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "avatars_owner_delete" ON storage.objects;
CREATE POLICY "avatars_owner_delete" ON storage.objects
    FOR DELETE TO authenticated
    USING (
        bucket_id = 'avatars'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

-- Ensure legacy tables have user_id before indexing
ALTER TABLE public.ai_chats ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.images ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS owner_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 6. DATABASE PERFORMANCE INDEXES (Audit additions)
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
CREATE INDEX IF NOT EXISTS idx_study_rooms_host_updated ON public.study_rooms (host_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_study_room_members_user ON public.study_room_members (user_id);
CREATE INDEX IF NOT EXISTS idx_resource_bookmarks_user ON public.resource_bookmarks (user_id);
CREATE INDEX IF NOT EXISTS idx_resource_reviews_file ON public.resource_reviews (file_id);
CREATE INDEX IF NOT EXISTS idx_ai_chats_user_created ON public.ai_chats (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_document_qa_history_file ON public.document_qa_history (file_id, user_id, created_at DESC);

-- Ensure updated_at trigger on study_rooms
DROP TRIGGER IF EXISTS trg_study_rooms_updated_at ON public.study_rooms;
CREATE TRIGGER trg_study_rooms_updated_at
    BEFORE UPDATE ON public.study_rooms
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Ensure updated_at trigger on skill_roadmaps
DROP TRIGGER IF EXISTS trg_skill_roadmaps_updated_at ON public.skill_roadmaps;
CREATE TRIGGER trg_skill_roadmaps_updated_at
    BEFORE UPDATE ON public.skill_roadmaps
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Backfill any auth.users missing from public.profiles (safe repair)
INSERT INTO public.profiles (id, name, email, avatar)
SELECT
    u.id,
    COALESCE(
        NULLIF(u.raw_user_meta_data->>'name', ''),
        NULLIF(u.raw_user_meta_data->>'full_name', ''),
        split_part(COALESCE(u.email, 'student'), '@', 1)
    ),
    COALESCE(u.email, ''),
    COALESCE(
        NULLIF(u.raw_user_meta_data->>'avatar', ''),
        NULLIF(u.raw_user_meta_data->>'avatar_url', ''),
        ''
    )
FROM auth.users u
WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id)
ON CONFLICT (id) DO NOTHING;

-- Verify RLS is enabled on every core table (safety check)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friend_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.file_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_room_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_room_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_roadmaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_gamification ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xp_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;

-- Force PostgREST API schema cache reload immediately
NOTIFY pgrst, 'reload schema';


-- ============================================================================
-- StudyHub AI â€” Upload, Storage MIME Types & RPC Hardening Repair (004)
-- Safe & Idempotent: Never drops tables or deletes existing student data.
-- Fixes:
--   1. Updates 'academic-files' bucket allowed_mime_types to accept all valid
--      browser/OS academic MIME aliases (e.g., application/x-zip-compressed,
--      text/x-markdown, application/csv, image/jpg).
--   2. Adds explicit WITH CHECK clauses to storage.objects UPDATE policies.
--   3. Backfills any auth.users missing from public.profiles (prevents 23503
--      foreign-key errors on academic_files uploads & XP triggers).
--   4. Re-asserts handle_new_user trigger safety & revokes anon EXECUTE
--      permission on authenticated-only RPC helper functions.
--   5. Reloads PostgREST schema cache.
-- ============================================================================

-- 1. Storage bucket 'academic-files' â€” update allowed_mime_types on conflict!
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
        'application/vnd.msexcel',
        'text/plain',
        'text/csv',
        'text/comma-separated-values',
        'application/csv',
        'application/x-csv',
        'text/markdown',
        'text/x-markdown',
        'application/zip',
        'application/x-zip-compressed',
        'application/x-zip',
        'image/jpeg',
        'image/jpg',
        'image/png',
        'image/webp'
    ]
)
ON CONFLICT (id) DO UPDATE SET
    public = false,
    file_size_limit = 26214400,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Storage bucket 'avatars' â€” include image/jpg alias as defense-in-depth
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'avatars',
    'avatars',
    true,
    5242880, -- 5 MB max
    ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 5242880,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 3. Ensure storage.objects policies for BOTH buckets have clean WITH CHECK clauses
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
    )
    WITH CHECK (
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

DROP POLICY IF EXISTS "avatars_public_select" ON storage.objects;
CREATE POLICY "avatars_public_select" ON storage.objects
    FOR SELECT TO public
    USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "avatars_owner_insert" ON storage.objects;
CREATE POLICY "avatars_owner_insert" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'avatars'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "avatars_owner_update" ON storage.objects;
CREATE POLICY "avatars_owner_update" ON storage.objects
    FOR UPDATE TO authenticated
    USING (
        bucket_id = 'avatars'
        AND (storage.foldername(name))[1] = auth.uid()::text
    )
    WITH CHECK (
        bucket_id = 'avatars'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "avatars_owner_delete" ON storage.objects;
CREATE POLICY "avatars_owner_delete" ON storage.objects
    FOR DELETE TO authenticated
    USING (
        bucket_id = 'avatars'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

-- 4. Backfill any auth.users missing from public.profiles (prevents 23503 FK failures)
INSERT INTO public.profiles (id, name, email, avatar)
SELECT
    u.id,
    COALESCE(
        NULLIF(u.raw_user_meta_data->>'name', ''),
        NULLIF(u.raw_user_meta_data->>'full_name', ''),
        split_part(COALESCE(u.email, 'student'), '@', 1)
    ),
    COALESCE(u.email, ''),
    COALESCE(
        NULLIF(u.raw_user_meta_data->>'avatar', ''),
        NULLIF(u.raw_user_meta_data->>'avatar_url', ''),
        NULLIF(u.raw_user_meta_data->>'picture', ''),
        ''
    )
FROM auth.users u
WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id)
ON CONFLICT (id) DO NOTHING;

-- 5. Fix academic_files RLS snapshot bug on INSERT ... RETURNING *
-- Previously, SELECT policy only called SECURITY DEFINER can_access_academic_file(id, auth.uid()),
-- which could not see the uncommitted row during INSERT ... RETURNING * and threw:
--   "new row violates row-level security policy for table academic_files"
-- Checking owner_id = auth.uid() directly fixes INSERT/UPDATE/DELETE returning immediately.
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

-- 6. Revoke anon EXECUTE access on all authenticated-only RPCs (defense in depth)
REVOKE ALL ON FUNCTION public.are_friends(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.are_friends(UUID, UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.is_file_owner(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_file_owner(UUID, UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.can_access_academic_file(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_academic_file(UUID, UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.can_access_storage_object(TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_storage_object(TEXT, UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.search_students(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_students(TEXT) TO authenticated;
REVOKE ALL ON FUNCTION public.get_student_profile(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_student_profile(UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.send_friend_request(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_friend_request(UUID, TEXT) TO authenticated;
REVOKE ALL ON FUNCTION public.accept_friend_request(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_friend_request(UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.reject_friend_request(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reject_friend_request(UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.remove_friendship(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.remove_friendship(UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.update_file_sharing(UUID, TEXT, UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_file_sharing(UUID, TEXT, UUID[]) TO authenticated;
REVOKE ALL ON FUNCTION public.revoke_file_share(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revoke_file_share(UUID, UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.award_xp_internal(UUID, TEXT, VARCHAR, VARCHAR, INTEGER) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_weekly_xp_goal(INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_weekly_xp_goal(INTEGER) TO authenticated;
REVOKE ALL ON FUNCTION public.get_friends_leaderboard() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_friends_leaderboard() TO authenticated;
REVOKE ALL ON FUNCTION public.is_room_member(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_room_member(UUID, UUID) TO authenticated;

-- 7. Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';


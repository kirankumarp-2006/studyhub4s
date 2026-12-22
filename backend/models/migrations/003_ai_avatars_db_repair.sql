-- ============================================================================
-- StudyHub AI — Database Repair, AI RAG Conversations & Avatars Migration (003)
-- Safe & Idempotent: Never drops tables or deletes existing student data.
-- Run AFTER 001 and 002 in Supabase SQL Editor.
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. PROFILES: Add avatar_path for safe old-file cleanup
-- ────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS avatar_path TEXT DEFAULT '';

-- ────────────────────────────────────────────────────────────────────────────
-- 2. ACADEMIC FILES: Add RAG indexing status metadata
-- ────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.academic_files
    ADD COLUMN IF NOT EXISTS processing_status VARCHAR(24) NOT NULL DEFAULT 'none'
        CHECK (processing_status IN ('none', 'processing', 'ready', 'no_text', 'error'));

ALTER TABLE public.academic_files
    ADD COLUMN IF NOT EXISTS chunk_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.academic_files
    ADD COLUMN IF NOT EXISTS page_count INTEGER NOT NULL DEFAULT 0;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. DOCUMENT CHUNKS (Page-Aware Retrieval / RAG with Postgres FTS)
-- ────────────────────────────────────────────────────────────────────────────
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

-- ────────────────────────────────────────────────────────────────────────────
-- 4. AI CONVERSATIONS & MESSAGES (Strict Per-User Privacy)
-- ────────────────────────────────────────────────────────────────────────────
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

-- ────────────────────────────────────────────────────────────────────────────
-- 5. SUPABASE STORAGE BUCKET: 'avatars' (Profile Pictures — max 5 MB)
-- Public read for displaying student avatars on profiles/friends/rooms;
-- Write/Update/Delete strictly limited to authenticated owner folder <uid>/...
-- Private academic documents remain strictly inside private 'academic-files'.
-- ────────────────────────────────────────────────────────────────────────────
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

-- ────────────────────────────────────────────────────────────────────────────
-- 6. DATABASE PERFORMANCE INDEXES (Audit additions)
-- ────────────────────────────────────────────────────────────────────────────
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

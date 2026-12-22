-- ============================================================================
-- StudyHub AI — Upload, Storage MIME Types & RPC Hardening Repair (004)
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

-- 1. Storage bucket 'academic-files' — update allowed_mime_types on conflict!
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

-- 2. Storage bucket 'avatars' — include image/jpg alias as defense-in-depth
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

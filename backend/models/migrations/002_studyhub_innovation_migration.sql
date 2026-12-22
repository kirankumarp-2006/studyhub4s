-- ============================================================================
-- StudyHub AI — Innovation Migration (002)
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

-- ────────────────────────────────────────────────────────────────────────────
-- 1. STUDYVERSE GAMIFICATION
-- ────────────────────────────────────────────────────────────────────────────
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

-- ────────────────────────────────────────────────────────────────────────────
-- 2. VIRTUAL STUDY ROOMS
-- ────────────────────────────────────────────────────────────────────────────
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

-- ────────────────────────────────────────────────────────────────────────────
-- 3. SKILL ROADMAPS
-- ────────────────────────────────────────────────────────────────────────────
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

-- ────────────────────────────────────────────────────────────────────────────
-- 4. SMART EXAM PREP — QUIZ ATTEMPTS & WEAK TOPICS
-- ────────────────────────────────────────────────────────────────────────────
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

-- ────────────────────────────────────────────────────────────────────────────
-- 5. CAMPUS RESOURCE HUB (Bookmarks, Ratings/Reviews, Reports)
-- ────────────────────────────────────────────────────────────────────────────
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

-- ────────────────────────────────────────────────────────────────────────────
-- 6. AI DOCUMENT ASSISTANT HISTORY
-- ────────────────────────────────────────────────────────────────────────────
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

-- ────────────────────────────────────────────────────────────────────────────
-- 7. ENABLE ROW LEVEL SECURITY ON ALL NEW TABLES
-- ────────────────────────────────────────────────────────────────────────────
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

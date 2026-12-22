import { generateWithFallback } from '../config/gemini.js';
import { handleSupabaseError, ensureProfileExists } from '../middleware/authMiddleware.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ════════════════════════════════════════════════════════════════════════════
// 1. STUDYVERSE GAMIFICATION (Read-only XP; anti-cheat server-side triggers!)
// ════════════════════════════════════════════════════════════════════════════
export const getStudyVerse = async (req, res) => {
  try {
    const userId = req.user.id;
    const [gamRes, achRes, myAchRes, eventsRes, lbRes] = await Promise.all([
      req.supabase.from('user_gamification').select('*').eq('user_id', userId).maybeSingle(),
      req.supabase.from('achievements').select('*').order('criteria_threshold', { ascending: true }),
      req.supabase.from('user_achievements').select('*').eq('user_id', userId),
      req.supabase.from('xp_events').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(20),
      req.supabase.rpc('get_friends_leaderboard')
    ]);

    const firstErr = gamRes.error || achRes.error || myAchRes.error || eventsRes.error || lbRes.error;
    if (firstErr) return handleSupabaseError(res, firstErr, 'Failed to load StudyVerse data');

    const unlockedMap = new Map((myAchRes.data || []).map((u) => [u.achievement_id, u.unlocked_at]));
    const stats = gamRes.data || {
      user_id: userId,
      xp: 0,
      level: 1,
      current_streak: 0,
      longest_streak: 0,
      weekly_xp: 0,
      weekly_goal_xp: 300,
      last_study_date: null
    };

    const achievements = (achRes.data || []).map((a) => ({
      ...a,
      unlocked: unlockedMap.has(a.id),
      unlocked_at: unlockedMap.get(a.id) || null
    }));

    return res.json({
      success: true,
      data: {
        stats: {
          ...stats,
          xp_in_level: stats.xp % 200,
          next_level_xp: 200
        },
        achievements,
        activity: eventsRes.data || [],
        leaderboard: lbRes.data || []
      }
    });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const setWeeklyGoal = async (req, res) => {
  try {
    const goal = Number(req.body?.weekly_goal_xp);
    if (!Number.isFinite(goal) || goal < 50 || goal > 10000) {
      return res.status(400).json({ success: false, message: 'Weekly goal must be between 50 and 10,000 XP.' });
    }
    const { data, error } = await req.supabase.rpc('set_weekly_xp_goal', { new_goal: Math.round(goal) });
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

// ════════════════════════════════════════════════════════════════════════════
// 2. VIRTUAL STUDY ROOMS
// ════════════════════════════════════════════════════════════════════════════
export const getRooms = async (req, res) => {
  try {
    const { data, error } = await req.supabase
      .from('study_rooms')
      .select(`
        *,
        host:profiles!study_rooms_host_id_fkey (id, name, avatar),
        study_room_members (
          id, user_id, role, status, joined_at,
          member:profiles!study_room_members_user_id_fkey (id, name, avatar)
        ),
        study_room_resources (
          id, file_id, shared_by, created_at,
          file:academic_files (id, title, file_type, file_size_bytes, category)
        )
      `)
      .order('updated_at', { ascending: false });

    if (error) return handleSupabaseError(res, error, 'Failed to load study rooms');
    return res.json({ success: true, data: data || [] });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const createRoom = async (req, res) => {
  try {
    const b = req.body || {};
    if (!b.title || !b.title.trim()) {
      return res.status(400).json({ success: false, message: 'Room title is required.' });
    }
    await ensureProfileExists(req);
    const durationMin = Math.max(5, Math.min(120, Number(b.timer_minutes) || 25));
    const { data: room, error } = await req.supabase
      .from('study_rooms')
      .insert({
        host_id: req.user.id,
        title: b.title.trim().slice(0, 180),
        description: (b.description || '').trim().slice(0, 500),
        subject: (b.subject || 'General').trim().slice(0, 120),
        shared_goal: (b.shared_goal || '').trim().slice(0, 300),
        is_private: b.is_private !== false,
        timer_duration_seconds: durationMin * 60,
        timer_remaining_seconds: durationMin * 60
      })
      .select('*')
      .single();

    if (error) return handleSupabaseError(res, error, 'Failed to create study room');

    // Add host as active member
    const { error: hostMemErr } = await req.supabase.from('study_room_members').insert({
      room_id: room.id,
      user_id: req.user.id,
      role: 'host',
      status: 'active'
    });
    if (hostMemErr) console.warn('Host room membership insert warning:', hostMemErr.message);

    // Optional initial invited friends (fixed: avoid unsafe .catch() on PostgrestBuilder)
    const invitedIds = Array.isArray(b.invited_friend_ids)
      ? b.invited_friend_ids.filter((id) => UUID_REGEX.test(id) && id !== req.user.id)
      : [];
    for (const fid of invitedIds) {
      const { error: invErr } = await req.supabase
        .from('study_room_members')
        .insert({ room_id: room.id, user_id: fid, role: 'member', status: 'invited' });
      if (invErr) console.warn('Room invite skipped:', invErr.message);
    }

    return res.status(201).json({ success: true, data: room });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const inviteToRoom = async (req, res) => {
  try {
    const { id } = req.params;
    const { friendUserId } = req.body || {};
    if (!UUID_REGEX.test(id) || !UUID_REGEX.test(friendUserId || '')) {
      return res.status(400).json({ success: false, message: 'Valid room and friend ID required.' });
    }
    const { data, error } = await req.supabase
      .from('study_room_members')
      .upsert(
        { room_id: id, user_id: friendUserId, role: 'member', status: 'invited' },
        { onConflict: 'room_id,user_id' }
      )
      .select('*')
      .single();
    if (error) return handleSupabaseError(res, error, 'Could not invite friend (only accepted friends can be invited by host)');
    return res.json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const joinRoom = async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) return res.status(400).json({ success: false, message: 'Invalid room ID.' });

    const { data: existing } = await req.supabase
      .from('study_room_members')
      .select('id')
      .eq('room_id', id)
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (existing) {
      const { error } = await req.supabase
        .from('study_room_members')
        .update({ status: 'active' })
        .eq('id', existing.id);
      if (error) return handleSupabaseError(res, error);
    } else {
      const { error } = await req.supabase
        .from('study_room_members')
        .insert({ room_id: id, user_id: req.user.id, role: 'member', status: 'active' });
      if (error) return handleSupabaseError(res, error, 'Unable to join private room without invite');
    }
    return res.json({ success: true, message: 'Joined study room!' });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const leaveRoom = async (req, res) => {
  try {
    const { id } = req.params;
    const { error } = await req.supabase
      .from('study_room_members')
      .delete()
      .eq('room_id', id)
      .eq('user_id', req.user.id);
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, message: 'Left study room.' });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const updateRoom = async (req, res) => {
  try {
    const { id } = req.params;
    const b = req.body || {};
    const updates = { updated_at: new Date().toISOString() };
    if (typeof b.shared_goal === 'string') updates.shared_goal = b.shared_goal.trim().slice(0, 300);
    if (b.goal_progress !== undefined) updates.goal_progress = Math.max(0, Math.min(100, Number(b.goal_progress) || 0));
    if (typeof b.timer_running === 'boolean') updates.timer_running = b.timer_running;
    if (b.timer_remaining_seconds !== undefined) updates.timer_remaining_seconds = Math.max(0, Number(b.timer_remaining_seconds) || 0);
    if (['focus', 'break'].includes(b.timer_mode)) updates.timer_mode = b.timer_mode;
    if (b.timer_duration_seconds !== undefined) updates.timer_duration_seconds = Math.max(60, Math.min(7200, Number(b.timer_duration_seconds) || 1500));
    if (b.timer_running !== undefined || b.timer_remaining_seconds !== undefined) {
      updates.timer_updated_at = new Date().toISOString();
    }

    const { data, error } = await req.supabase
      .from('study_rooms')
      .update(updates)
      .eq('id', id)
      .select('*')
      .single();
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const addRoomResource = async (req, res) => {
  try {
    const { id } = req.params;
    const { fileId } = req.body || {};
    if (!UUID_REGEX.test(id) || !UUID_REGEX.test(fileId || '')) {
      return res.status(400).json({ success: false, message: 'Valid room and file ID required.' });
    }
    const { data, error } = await req.supabase
      .from('study_room_resources')
      .insert({ room_id: id, file_id: fileId, shared_by: req.user.id })
      .select('*')
      .single();
    if (error) return handleSupabaseError(res, error, 'Could not share file to room');
    return res.status(201).json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const deleteRoom = async (req, res) => {
  try {
    const { error } = await req.supabase
      .from('study_rooms')
      .delete()
      .eq('id', req.params.id)
      .eq('host_id', req.user.id);
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, message: 'Room deleted.' });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

// ════════════════════════════════════════════════════════════════════════════
// 3. SKILL ROADMAPS
// ════════════════════════════════════════════════════════════════════════════
export const getRoadmaps = async (req, res) => {
  try {
    const { data, error } = await req.supabase
      .from('skill_roadmaps')
      .select('*, skill_topics (*)')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, data: data || [] });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const createRoadmap = async (req, res) => {
  try {
    const b = req.body || {};
    if (!b.title || !b.title.trim()) {
      return res.status(400).json({ success: false, message: 'Skill roadmap title is required.' });
    }
    await ensureProfileExists(req);
    const { data: roadmap, error } = await req.supabase
      .from('skill_roadmaps')
      .insert({
        user_id: req.user.id,
        title: b.title.trim().slice(0, 180),
        category: (b.category || 'Computer Science').trim().slice(0, 100),
        description: (b.description || '').trim().slice(0, 500),
        color: (b.color || '#8055F6').trim().slice(0, 30),
        target_date: b.target_date || null
      })
      .select('*')
      .single();
    if (error) return handleSupabaseError(res, error);

    if (Array.isArray(b.topics) && b.topics.length > 0) {
      const rows = b.topics
        .map((t, i) => ({
          roadmap_id: roadmap.id,
          user_id: req.user.id,
          title: String(t).trim().slice(0, 200),
          order_index: i
        }))
        .filter((r) => r.title);
      if (rows.length > 0) {
        const { error: topicErr } = await req.supabase.from('skill_topics').insert(rows);
        if (topicErr) console.warn('Roadmap topics insert warning:', topicErr.message);
      }
    }

    const { data: full } = await req.supabase
      .from('skill_roadmaps')
      .select('*, skill_topics (*)')
      .eq('id', roadmap.id)
      .single();

    return res.status(201).json({ success: true, data: full || { ...roadmap, skill_topics: [] } });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const deleteRoadmap = async (req, res) => {
  try {
    const { error } = await req.supabase
      .from('skill_roadmaps')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.user.id);
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, message: 'Roadmap deleted.' });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const addRoadmapTopic = async (req, res) => {
  try {
    const { id } = req.params;
    const title = (req.body?.title || '').trim();
    if (!title) return res.status(400).json({ success: false, message: 'Topic title is required.' });
    const { data, error } = await req.supabase
      .from('skill_topics')
      .insert({ roadmap_id: id, user_id: req.user.id, title: title.slice(0, 200), order_index: Number(req.body?.order_index) || 0 })
      .select('*')
      .single();
    if (error) return handleSupabaseError(res, error);
    return res.status(201).json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const toggleRoadmapTopic = async (req, res) => {
  try {
    const { topicId } = req.params;
    const { data: curr, error: fErr } = await req.supabase
      .from('skill_topics')
      .select('id, is_completed')
      .eq('id', topicId)
      .eq('user_id', req.user.id)
      .maybeSingle();
    if (fErr) return handleSupabaseError(res, fErr);
    if (!curr) return res.status(404).json({ success: false, message: 'Topic not found.' });

    const next = !curr.is_completed;
    const { data, error } = await req.supabase
      .from('skill_topics')
      .update({ is_completed: next, completed_at: next ? new Date().toISOString() : null })
      .eq('id', topicId)
      .eq('user_id', req.user.id)
      .select('*')
      .single();
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const deleteRoadmapTopic = async (req, res) => {
  try {
    const { error } = await req.supabase
      .from('skill_topics')
      .delete()
      .eq('id', req.params.topicId)
      .eq('user_id', req.user.id);
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

// ════════════════════════════════════════════════════════════════════════════
// 4. SMART EXAM PREP (Quizzes, Analytics & Weak Topic Recommendations)
// ════════════════════════════════════════════════════════════════════════════
export const getExamPrepAnalytics = async (req, res) => {
  try {
    const userId = req.user.id;
    const [examsRes, attemptsRes] = await Promise.all([
      req.supabase.from('exams').select('*').eq('user_id', userId).order('exam_date', { ascending: true }),
      req.supabase.from('quiz_attempts').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(30)
    ]);
    if (examsRes.error || attemptsRes.error) {
      return handleSupabaseError(res, examsRes.error || attemptsRes.error);
    }

    const attempts = attemptsRes.data || [];
    const weakCount = {};
    const subjectScores = {};

    attempts.forEach((a) => {
      if (!subjectScores[a.subject]) subjectScores[a.subject] = { total: 0, count: 0 };
      subjectScores[a.subject].total += a.score_pct;
      subjectScores[a.subject].count += 1;
      (a.weak_topics || []).forEach((t) => {
        weakCount[t] = (weakCount[t] || 0) + 1;
      });
    });

    const weakTopics = Object.entries(weakCount)
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const subjectBreakdown = Object.entries(subjectScores).map(([subject, s]) => ({
      subject,
      averageScore: Math.round(s.total / s.count),
      attempts: s.count
    }));

    const overallAvg = attempts.length
      ? Math.round(attempts.reduce((sum, a) => sum + a.score_pct, 0) / attempts.length)
      : 0;

    return res.json({
      success: true,
      data: {
        exams: examsRes.data || [],
        attempts,
        overallAverage: overallAvg,
        weakTopics,
        subjectBreakdown
      }
    });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const generatePracticeQuiz = async (req, res) => {
  try {
    const { subject = 'Computer Science', topic = 'Core Concepts', count = 5 } = req.body || {};
    const qCount = Math.max(3, Math.min(8, Number(count) || 5));

    const { text: raw } = await generateWithFallback({
      systemInstruction: 'You generate accurate, college-level multiple choice quizzes. Return ONLY a valid JSON array — no markdown fences, no commentary.',
      prompt: `Generate exactly ${qCount} MCQs on Subject: "${subject}", Topic: "${topic}".
Each item must match:
{"question":"...","topic":"short subtopic name","options":["Option A","Option B","Option C","Option D"],"answerIndex":0,"explanation":"brief accurate explanation"}`,
      temperature: 0.3
    });

    const cleaned = raw.replace(/```json|```/g, '').trim();
    let parsed = null;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      const start = cleaned.indexOf('[');
      const end = cleaned.lastIndexOf(']');
      if (start !== -1 && end > start) {
        parsed = JSON.parse(cleaned.slice(start, end + 1));
      }
    }

    if (!Array.isArray(parsed) || parsed.length === 0) {
      return res.status(502).json({
        success: false,
        message: 'AI returned an invalid quiz format. Please try generating again.'
      });
    }

    const questions = parsed.slice(0, qCount).map((q) => ({
      question: String(q.question || ''),
      topic: String(q.topic || topic),
      options: Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : ['A', 'B', 'C', 'D'],
      answerIndex: Math.max(0, Math.min(3, Number(q.answerIndex) || 0)),
      explanation: String(q.explanation || '')
    }));

    return res.json({ success: true, data: { subject, topic, questions } });
  } catch (err) {
    if (err?.code?.startsWith('AI_')) {
      return res.status(err.status || 502).json({ success: false, code: err.code, message: err.message });
    }
    return handleSupabaseError(res, err);
  }
};

export const submitQuizAttempt = async (req, res) => {
  try {
    const { subject, topic, exam_id, questions, answers } = req.body || {};
    if (!Array.isArray(questions) || questions.length === 0 || !Array.isArray(answers)) {
      return res.status(400).json({ success: false, message: 'Questions and answers are required.' });
    }

    let correct = 0;
    const weakSet = new Set();

    questions.forEach((q, idx) => {
      if (Number(answers[idx]) === Number(q.answerIndex)) {
        correct += 1;
      } else if (q.topic) {
        weakSet.add(String(q.topic).trim());
      }
    });

    const total = questions.length;
    const scorePct = Math.round((correct / total) * 100);
    const weakTopics = [...weakSet];

    const { data, error } = await req.supabase
      .from('quiz_attempts')
      .insert({
        user_id: req.user.id,
        exam_id: exam_id && UUID_REGEX.test(exam_id) ? exam_id : null,
        subject: (subject || 'General').slice(0, 120),
        topic: (topic || 'General').slice(0, 180),
        total_questions: total,
        correct_answers: correct,
        score_pct: scorePct,
        weak_topics: weakTopics,
        questions_json: questions
      })
      .select('*')
      .single();

    if (error) return handleSupabaseError(res, error);
    return res.status(201).json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

// ════════════════════════════════════════════════════════════════════════════
// 5. CAMPUS RESOURCE HUB (Respects academic_files RLS permissions!)
// ════════════════════════════════════════════════════════════════════════════
export const getCampusHubResources = async (req, res) => {
  try {
    const { q, category, sort = 'recent', bookmarked } = req.query;

    let query = req.supabase
      .from('academic_files')
      .select(`
        id, owner_id, title, description, category, subject, file_name, file_type,
        mime_type, file_size_bytes, visibility, created_at,
        owner:profiles!academic_files_owner_id_fkey (id, name, avatar, college_name, course)
      `)
      .order('created_at', { ascending: false });

    if (category && category !== 'All') {
      query = query.eq('category', category);
    }

    const [filesRes, bookmarksRes, reviewsRes] = await Promise.all([
      query,
      req.supabase.from('resource_bookmarks').select('file_id').eq('user_id', req.user.id),
      req.supabase.from('resource_reviews').select('file_id, rating, comment, user_id, created_at, reviewer:profiles!resource_reviews_user_id_fkey (id, name)')
    ]);

    if (filesRes.error) return handleSupabaseError(res, filesRes.error);
    if (bookmarksRes.error) return handleSupabaseError(res, bookmarksRes.error);
    if (reviewsRes.error) return handleSupabaseError(res, reviewsRes.error);
    const bookmarkSet = new Set((bookmarksRes.data || []).map((b) => b.file_id));

    const reviewsByFile = {};
    (reviewsRes.data || []).forEach((r) => {
      if (!reviewsByFile[r.file_id]) reviewsByFile[r.file_id] = [];
      reviewsByFile[r.file_id].push(r);
    });

    let items = (filesRes.data || []).map((f) => {
      const revs = reviewsByFile[f.id] || [];
      const avgRating = revs.length
        ? Number((revs.reduce((s, r) => s + r.rating, 0) / revs.length).toFixed(1))
        : 0;
      return {
        ...f,
        bookmarked: bookmarkSet.has(f.id),
        avgRating,
        reviewCount: revs.length,
        reviews: revs.slice(0, 5)
      };
    });

    if (bookmarked === 'true') {
      items = items.filter((i) => i.bookmarked);
    }
    if (typeof q === 'string' && q.trim()) {
      const term = q.trim().toLowerCase();
      items = items.filter(
        (i) =>
          (i.title || '').toLowerCase().includes(term) ||
          (i.subject || '').toLowerCase().includes(term) ||
          (i.category || '').toLowerCase().includes(term) ||
          (i.owner?.name || '').toLowerCase().includes(term)
      );
    }
    if (sort === 'popular') {
      items.sort((a, b) => b.avgRating - a.avgRating || b.reviewCount - a.reviewCount);
    }

    return res.json({ success: true, data: items });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const toggleResourceBookmark = async (req, res) => {
  try {
    const { fileId } = req.params;
    if (!UUID_REGEX.test(fileId)) return res.status(400).json({ success: false, message: 'Invalid file ID.' });
    const { data: existing, error: fetchErr } = await req.supabase
      .from('resource_bookmarks')
      .select('id')
      .eq('user_id', req.user.id)
      .eq('file_id', fileId)
      .maybeSingle();

    if (fetchErr) return handleSupabaseError(res, fetchErr);

    if (existing) {
      const { error: delErr } = await req.supabase.from('resource_bookmarks').delete().eq('id', existing.id);
      if (delErr) return handleSupabaseError(res, delErr);
      return res.json({ success: true, bookmarked: false });
    }
    const { error } = await req.supabase
      .from('resource_bookmarks')
      .insert({ user_id: req.user.id, file_id: fileId });
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, bookmarked: true });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const submitResourceReview = async (req, res) => {
  try {
    const { fileId } = req.params;
    const rating = Math.max(1, Math.min(5, Number(req.body?.rating) || 5));
    const comment = (req.body?.comment || '').trim().slice(0, 500);
    const { data, error } = await req.supabase
      .from('resource_reviews')
      .upsert(
        { file_id: fileId, user_id: req.user.id, rating, comment },
        { onConflict: 'file_id,user_id' }
      )
      .select('*')
      .single();
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const reportResource = async (req, res) => {
  try {
    const { fileId } = req.params;
    const reason = (req.body?.reason || '').trim().slice(0, 200);
    const details = (req.body?.details || '').trim().slice(0, 600);
    if (!reason) return res.status(400).json({ success: false, message: 'Please provide a reason for reporting.' });

    const { data, error } = await req.supabase
      .from('resource_reports')
      .upsert(
        { file_id: fileId, reporter_id: req.user.id, reason, details },
        { onConflict: 'file_id,reporter_id' }
      )
      .select('*')
      .single();
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, message: 'Report submitted for review.', data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

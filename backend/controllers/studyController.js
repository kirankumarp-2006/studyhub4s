import { handleSupabaseError } from '../middleware/authMiddleware.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ─── COURSES ─────────────────────────────────────────────────────────────────
export const getCourses = async (req, res) => {
  try {
    const { data, error } = await req.supabase
      .from('courses')
      .select('*')
      .eq('user_id', req.user.id)
      .order('last_accessed_at', { ascending: false });
    if (error) return handleSupabaseError(res, error, 'Failed to fetch courses');
    return res.json({ success: true, data: data || [] });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const createCourse = async (req, res) => {
  try {
    const b = req.body || {};
    if (!b.title || !b.title.trim()) {
      return res.status(400).json({ success: false, message: 'Course title is required.' });
    }
    const { data, error } = await req.supabase
      .from('courses')
      .insert({
        user_id: req.user.id,
        title: b.title.trim().slice(0, 180),
        code: (b.code || '').trim().slice(0, 40),
        instructor: (b.instructor || '').trim().slice(0, 120),
        semester: (b.semester || '').trim().slice(0, 50),
        credits: Number.isFinite(Number(b.credits)) ? Math.max(0, Math.min(12, Number(b.credits))) : 3,
        description: (b.description || '').trim().slice(0, 1000),
        color: (b.color || '#6366f1').trim().slice(0, 30),
        progress: Number.isFinite(Number(b.progress)) ? Math.max(0, Math.min(100, Number(b.progress))) : 0
      })
      .select('*')
      .single();
    if (error) return handleSupabaseError(res, error, 'Failed to create course');
    return res.status(201).json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const updateCourse = async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) return res.status(400).json({ success: false, message: 'Invalid course ID.' });
    const b = req.body || {};
    const updates = { last_accessed_at: new Date().toISOString() };
    if (typeof b.title === 'string') updates.title = b.title.trim().slice(0, 180);
    if (typeof b.code === 'string') updates.code = b.code.trim().slice(0, 40);
    if (typeof b.instructor === 'string') updates.instructor = b.instructor.trim().slice(0, 120);
    if (typeof b.semester === 'string') updates.semester = b.semester.trim().slice(0, 50);
    if (typeof b.description === 'string') updates.description = b.description.trim().slice(0, 1000);
    if (typeof b.color === 'string') updates.color = b.color.trim().slice(0, 30);
    if (b.progress !== undefined) updates.progress = Math.max(0, Math.min(100, Number(b.progress) || 0));
    if (b.credits !== undefined) updates.credits = Math.max(0, Math.min(12, Number(b.credits) || 0));

    const { data, error } = await req.supabase
      .from('courses')
      .update(updates)
      .eq('id', id)
      .eq('user_id', req.user.id)
      .select('*')
      .single();
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const deleteCourse = async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) return res.status(400).json({ success: false, message: 'Invalid course ID.' });
    const { error } = await req.supabase.from('courses').delete().eq('id', id).eq('user_id', req.user.id);
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, message: 'Course deleted.' });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

// ─── NOTES ───────────────────────────────────────────────────────────────────
export const getNotes = async (req, res) => {
  try {
    const { data, error } = await req.supabase
      .from('notes')
      .select('*')
      .eq('user_id', req.user.id)
      .order('is_pinned', { ascending: false })
      .order('updated_at', { ascending: false });
    if (error) return handleSupabaseError(res, error, 'Failed to fetch notes');
    return res.json({ success: true, data: data || [] });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const createNote = async (req, res) => {
  try {
    const b = req.body || {};
    const { data, error } = await req.supabase
      .from('notes')
      .insert({
        user_id: req.user.id,
        course_id: b.course_id && UUID_REGEX.test(b.course_id) ? b.course_id : null,
        title: (b.title || 'Untitled Note').trim().slice(0, 255),
        content: b.content || '',
        subject: (b.subject || b.category || 'General').trim().slice(0, 120),
        category: (b.category || 'General').trim().slice(0, 80),
        color: (b.color || 'Dark Glass').trim().slice(0, 40),
        is_pinned: Boolean(b.is_pinned),
        is_favorite: Boolean(b.is_favorite),
        is_archived: Boolean(b.is_archived),
        reminder_enabled: Boolean(b.reminder_enabled),
        reminder_date: b.reminder_date || null,
        reminder_time: b.reminder_time || null,
        reminder_repeat: b.reminder_repeat || 'One-time'
      })
      .select('*')
      .single();
    if (error) return handleSupabaseError(res, error, 'Failed to create note');
    return res.status(201).json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const updateNote = async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) return res.status(400).json({ success: false, message: 'Invalid note ID.' });
    const b = req.body || {};
    const updates = { last_accessed_at: new Date().toISOString() };
    if (typeof b.title === 'string') updates.title = b.title.trim().slice(0, 255);
    if (typeof b.content === 'string') updates.content = b.content;
    if (typeof b.subject === 'string') updates.subject = b.subject.trim().slice(0, 120);
    if (typeof b.category === 'string') updates.category = b.category.trim().slice(0, 80);
    if (typeof b.color === 'string') updates.color = b.color.trim().slice(0, 40);
    if (b.course_id !== undefined) updates.course_id = b.course_id && UUID_REGEX.test(b.course_id) ? b.course_id : null;
    if (typeof b.is_pinned === 'boolean') updates.is_pinned = b.is_pinned;
    if (typeof b.is_favorite === 'boolean') updates.is_favorite = b.is_favorite;
    if (typeof b.is_archived === 'boolean') updates.is_archived = b.is_archived;
    if (typeof b.reminder_enabled === 'boolean') updates.reminder_enabled = b.reminder_enabled;
    if (b.reminder_date !== undefined) updates.reminder_date = b.reminder_date || null;
    if (b.reminder_time !== undefined) updates.reminder_time = b.reminder_time || null;
    if (typeof b.reminder_repeat === 'string') updates.reminder_repeat = b.reminder_repeat;

    const { data, error } = await req.supabase
      .from('notes')
      .update(updates)
      .eq('id', id)
      .eq('user_id', req.user.id)
      .select('*')
      .single();
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const deleteNote = async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) return res.status(400).json({ success: false, message: 'Invalid note ID.' });
    const { error } = await req.supabase.from('notes').delete().eq('id', id).eq('user_id', req.user.id);
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, message: 'Note deleted.' });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

// ─── STUDY TASKS ─────────────────────────────────────────────────────────────
export const getTasks = async (req, res) => {
  try {
    const { data, error } = await req.supabase
      .from('study_tasks')
      .select('*')
      .eq('user_id', req.user.id)
      .order('due_date', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: false });
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, data: data || [] });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const createTask = async (req, res) => {
  try {
    const b = req.body || {};
    if (!b.title || !b.title.trim()) {
      return res.status(400).json({ success: false, message: 'Task title is required.' });
    }
    const { data, error } = await req.supabase
      .from('study_tasks')
      .insert({
        user_id: req.user.id,
        course_id: b.course_id && UUID_REGEX.test(b.course_id) ? b.course_id : null,
        title: b.title.trim().slice(0, 255),
        description: (b.description || '').trim(),
        subject: (b.subject || 'General').trim().slice(0, 120),
        day_label: (b.day_label || 'Today').trim().slice(0, 40),
        due_date: b.due_date || null,
        priority: ['low', 'medium', 'high'].includes(b.priority) ? b.priority : 'medium',
        status: ['Pending', 'In Progress', 'Completed'].includes(b.status) ? b.status : 'Pending'
      })
      .select('*')
      .single();
    if (error) return handleSupabaseError(res, error);
    return res.status(201).json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const updateTask = async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) return res.status(400).json({ success: false, message: 'Invalid task ID.' });
    const b = req.body || {};
    const updates = {};
    if (typeof b.title === 'string') updates.title = b.title.trim().slice(0, 255);
    if (typeof b.description === 'string') updates.description = b.description;
    if (typeof b.subject === 'string') updates.subject = b.subject.trim().slice(0, 120);
    if (typeof b.day_label === 'string') updates.day_label = b.day_label.trim().slice(0, 40);
    if (b.due_date !== undefined) updates.due_date = b.due_date || null;
    if (['low', 'medium', 'high'].includes(b.priority)) updates.priority = b.priority;
    if (['Pending', 'In Progress', 'Completed'].includes(b.status)) updates.status = b.status;

    const { data, error } = await req.supabase
      .from('study_tasks')
      .update(updates)
      .eq('id', id)
      .eq('user_id', req.user.id)
      .select('*')
      .single();
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const deleteTask = async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) return res.status(400).json({ success: false, message: 'Invalid task ID.' });
    const { error } = await req.supabase.from('study_tasks').delete().eq('id', id).eq('user_id', req.user.id);
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, message: 'Task deleted.' });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

// ─── EXAMS ───────────────────────────────────────────────────────────────────
export const getExams = async (req, res) => {
  try {
    const { data, error } = await req.supabase
      .from('exams')
      .select('*')
      .eq('user_id', req.user.id)
      .order('exam_date', { ascending: true });
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, data: data || [] });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const createExam = async (req, res) => {
  try {
    const b = req.body || {};
    if (!b.title || !b.exam_date) {
      return res.status(400).json({ success: false, message: 'Exam title and date are required.' });
    }
    const { data, error } = await req.supabase
      .from('exams')
      .insert({
        user_id: req.user.id,
        course_id: b.course_id && UUID_REGEX.test(b.course_id) ? b.course_id : null,
        title: b.title.trim().slice(0, 200),
        subject: (b.subject || '').trim().slice(0, 120),
        exam_date: b.exam_date,
        exam_time: (b.exam_time || '').trim().slice(0, 20),
        location: (b.location || '').trim().slice(0, 120),
        syllabus: (b.syllabus || '').trim(),
        readiness: Math.max(0, Math.min(100, Number(b.readiness) || 0))
      })
      .select('*')
      .single();
    if (error) return handleSupabaseError(res, error);
    return res.status(201).json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const updateExam = async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) return res.status(400).json({ success: false, message: 'Invalid exam ID.' });
    const b = req.body || {};
    const updates = {};
    if (typeof b.title === 'string') updates.title = b.title.trim().slice(0, 200);
    if (typeof b.subject === 'string') updates.subject = b.subject.trim().slice(0, 120);
    if (b.exam_date) updates.exam_date = b.exam_date;
    if (typeof b.exam_time === 'string') updates.exam_time = b.exam_time.trim().slice(0, 20);
    if (typeof b.location === 'string') updates.location = b.location.trim().slice(0, 120);
    if (typeof b.syllabus === 'string') updates.syllabus = b.syllabus;
    if (b.readiness !== undefined) updates.readiness = Math.max(0, Math.min(100, Number(b.readiness) || 0));

    const { data, error } = await req.supabase
      .from('exams')
      .update(updates)
      .eq('id', id)
      .eq('user_id', req.user.id)
      .select('*')
      .single();
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const deleteExam = async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) return res.status(400).json({ success: false, message: 'Invalid exam ID.' });
    const { error } = await req.supabase.from('exams').delete().eq('id', id).eq('user_id', req.user.id);
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, message: 'Exam deleted.' });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

// ─── STUDY SESSIONS ──────────────────────────────────────────────────────────
export const getSessions = async (req, res) => {
  try {
    const { data, error } = await req.supabase
      .from('study_sessions')
      .select('*')
      .eq('user_id', req.user.id)
      .order('session_date', { ascending: true })
      .order('start_time', { ascending: true });
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, data: data || [] });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const createSession = async (req, res) => {
  try {
    const b = req.body || {};
    if (!b.title || !b.session_date) {
      return res.status(400).json({ success: false, message: 'Session title and date are required.' });
    }
    const { data, error } = await req.supabase
      .from('study_sessions')
      .insert({
        user_id: req.user.id,
        course_id: b.course_id && UUID_REGEX.test(b.course_id) ? b.course_id : null,
        title: b.title.trim().slice(0, 200),
        subject: (b.subject || '').trim().slice(0, 120),
        session_date: b.session_date,
        start_time: (b.start_time || '18:00').slice(0, 10),
        duration_minutes: Math.max(10, Math.min(600, Number(b.duration_minutes) || 60)),
        notes: (b.notes || '').trim(),
        completed: Boolean(b.completed)
      })
      .select('*')
      .single();
    if (error) return handleSupabaseError(res, error);
    return res.status(201).json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const updateSession = async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) return res.status(400).json({ success: false, message: 'Invalid session ID.' });
    const b = req.body || {};
    const updates = {};
    if (typeof b.completed === 'boolean') updates.completed = b.completed;
    if (typeof b.title === 'string') updates.title = b.title.trim().slice(0, 200);
    if (b.session_date) updates.session_date = b.session_date;
    if (typeof b.start_time === 'string') updates.start_time = b.start_time.slice(0, 10);
    if (b.duration_minutes !== undefined) updates.duration_minutes = Math.max(10, Math.min(600, Number(b.duration_minutes) || 60));

    const { data, error } = await req.supabase
      .from('study_sessions')
      .update(updates)
      .eq('id', id)
      .eq('user_id', req.user.id)
      .select('*')
      .single();
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

export const deleteSession = async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) return res.status(400).json({ success: false, message: 'Invalid session ID.' });
    const { error } = await req.supabase.from('study_sessions').delete().eq('id', id).eq('user_id', req.user.id);
    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, message: 'Session deleted.' });
  } catch (err) {
    return handleSupabaseError(res, err);
  }
};

// ─── DASHBOARD SUMMARY ───────────────────────────────────────────────────────
export const getDashboardSummary = async (req, res) => {
  try {
    const userId = req.user.id;
    const today = new Date().toISOString().split('T')[0];

    const [tasksRes, examsRes, notesRes, coursesRes, sessionsRes, reqRes, friendsRes, sharedRes] = await Promise.all([
      req.supabase.from('study_tasks').select('*').eq('user_id', userId).order('due_date', { ascending: true, nullsFirst: false }),
      req.supabase.from('exams').select('*').eq('user_id', userId).gte('exam_date', today).order('exam_date', { ascending: true }).limit(5),
      req.supabase.from('notes').select('*').eq('user_id', userId).eq('is_archived', false).order('last_accessed_at', { ascending: false }).limit(6),
      req.supabase.from('courses').select('*').eq('user_id', userId).order('last_accessed_at', { ascending: false }).limit(6),
      req.supabase.from('study_sessions').select('*').eq('user_id', userId).gte('session_date', today).order('session_date', { ascending: true }).limit(5),
      req.supabase.from('friend_requests').select('id, sender_id, message, created_at, sender:profiles!friend_requests_sender_id_fkey(id, name, avatar, college_name, course)').eq('receiver_id', userId).eq('status', 'pending').order('created_at', { ascending: false }).limit(5),
      req.supabase.from('friendships').select('id, user_id_1, user_id_2, created_at, user1:profiles!friendships_user_id_1_fkey(id, name, avatar, college_name, course), user2:profiles!friendships_user_id_2_fkey(id, name, avatar, college_name, course)').or(`user_id_1.eq.${userId},user_id_2.eq.${userId}`).order('created_at', { ascending: false }).limit(5),
      req.supabase.from('academic_files').select('id', { count: 'exact', head: true }).neq('owner_id', userId)
    ]);

    const firstErr = tasksRes.error || examsRes.error || notesRes.error || coursesRes.error || reqRes.error || friendsRes.error;
    if (firstErr) {
      return handleSupabaseError(res, firstErr, 'Failed to load dashboard summary');
    }

    const allTasks = tasksRes.data || [];
    const completedTasks = allTasks.filter((t) => t.status === 'Completed').length;
    const recentConnections = (friendsRes.data || []).map((row) => {
      const friend = row.user_id_1 === userId ? row.user2 : row.user1;
      return { ...friend, connected_at: row.created_at };
    }).filter((f) => f && f.id);

    return res.json({
      success: true,
      data: {
        stats: {
          totalTasks: allTasks.length,
          completedTasks,
          pendingTasks: allTasks.length - completedTasks,
          studyProgress: allTasks.length ? Math.round((completedTasks / allTasks.length) * 100) : 0,
          upcomingExamsCount: (examsRes.data || []).length,
          coursesCount: (coursesRes.data || []).length,
          pendingRequestsCount: (reqRes.data || []).length,
          friendsCount: recentConnections.length,
          sharedWithMeCount: sharedRes.count || 0
        },
        upcomingTasks: allTasks.filter((t) => t.status !== 'Completed').slice(0, 5),
        upcomingExams: examsRes.data || [],
        recentNotes: notesRes.data || [],
        recentCourses: coursesRes.data || [],
        upcomingSessions: sessionsRes.data || [],
        pendingRequests: reqRes.data || [],
        recentConnections
      }
    });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to load dashboard summary');
  }
};

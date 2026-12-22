import { supabase } from './supabase';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

/**
 * Retrieve the current Supabase JWT access token.
 */
const getAccessToken = async () => {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  } catch {
    return null;
  }
};

/**
 * Authenticated fetch wrapper that automatically attaches the Supabase Bearer token
 * and returns parsed JSON with consistent error handling.
 */
export const authFetch = async (path, options = {}) => {
  const token = await getAccessToken();
  const headers = { ...(options.headers || {}) };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  // Only set JSON content-type when body is not FormData
  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers
  });

  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }

  if (!res.ok) {
    const err = new Error(json?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = json?.code || null;
    err.payload = json;
    throw err;
  }

  return json;
};

// Helper for legacy callers that swallow errors and return null on failure
const safeCall = async (fn, fallback = null) => {
  try {
    return await fn();
  } catch (err) {
    console.warn('API call error:', err.message);
    return fallback;
  }
};

// ─── Profiles & Student Discovery ────────────────────────────────────────────
export const fetchMyProfileAPI = () => authFetch('/profiles/me');
export const updateMyProfileAPI = (data) =>
  authFetch('/profiles/me', { method: 'PUT', body: JSON.stringify(data) });
export const discoverStudentsAPI = (q = '') =>
  authFetch(`/profiles/discover?q=${encodeURIComponent(q)}`);
export const fetchStudentProfileAPI = (id) =>
  authFetch(`/profiles/${encodeURIComponent(id)}`);

// ─── Friends & Connections ───────────────────────────────────────────────────
export const fetchFriendsAPI = (q = '') =>
  authFetch(`/friends${q ? `?q=${encodeURIComponent(q)}` : ''}`);
export const fetchFriendRequestsAPI = () => authFetch('/friends/requests');
export const sendFriendRequestAPI = (targetUserId, message = '') =>
  authFetch('/friends/requests', {
    method: 'POST',
    body: JSON.stringify({ targetUserId, message })
  });
export const acceptFriendRequestAPI = (requestId) =>
  authFetch(`/friends/requests/${encodeURIComponent(requestId)}/accept`, { method: 'POST' });
export const rejectFriendRequestAPI = (requestId) =>
  authFetch(`/friends/requests/${encodeURIComponent(requestId)}/reject`, { method: 'POST' });
export const cancelFriendRequestAPI = (requestId) =>
  authFetch(`/friends/requests/${encodeURIComponent(requestId)}`, { method: 'DELETE' });
export const removeFriendAPI = (friendUserId) =>
  authFetch(`/friends/${encodeURIComponent(friendUserId)}`, { method: 'DELETE' });

// ─── Secure Academic File Sharing ────────────────────────────────────────────
export const uploadAcademicFileAPI = (formData) =>
  authFetch('/academic-files', { method: 'POST', body: formData });
export const fetchMyAcademicFilesAPI = ({ visibility, category, q, favorites } = {}) => {
  const params = new URLSearchParams();
  if (visibility && visibility !== 'all') params.append('visibility', visibility);
  if (category && category !== 'All') params.append('category', category);
  if (q) params.append('q', q);
  if (favorites) params.append('favorites', 'true');
  const qs = params.toString();
  return authFetch(`/academic-files/mine${qs ? `?${qs}` : ''}`);
};
export const fetchSharedWithMeAPI = ({ category, fileType, ownerId, q } = {}) => {
  const params = new URLSearchParams();
  if (category && category !== 'All') params.append('category', category);
  if (fileType && fileType !== 'All') params.append('fileType', fileType);
  if (ownerId) params.append('ownerId', ownerId);
  if (q) params.append('q', q);
  const qs = params.toString();
  return authFetch(`/academic-files/shared-with-me${qs ? `?${qs}` : ''}`);
};
export const getSignedFileAccessAPI = (fileId, download = false) =>
  authFetch(`/academic-files/${encodeURIComponent(fileId)}/access${download ? '?download=true' : ''}`);
export const updateFileSharingAPI = (fileId, visibility, recipientIds = []) =>
  authFetch(`/academic-files/${encodeURIComponent(fileId)}/sharing`, {
    method: 'PUT',
    body: JSON.stringify({ visibility, recipientIds })
  });
export const revokeFileShareAPI = (fileId, targetUserId) =>
  authFetch(`/academic-files/${encodeURIComponent(fileId)}/shares/${encodeURIComponent(targetUserId)}`, {
    method: 'DELETE'
  });
export const toggleFavoriteFileAPI = (fileId) =>
  authFetch(`/academic-files/${encodeURIComponent(fileId)}/favorite`, { method: 'PATCH' });
export const deleteAcademicFileAPI = (fileId) =>
  authFetch(`/academic-files/${encodeURIComponent(fileId)}`, { method: 'DELETE' });

// ─── Notifications ───────────────────────────────────────────────────────────
export const fetchNotificationsAPI = () => authFetch('/notifications');
export const markNotificationReadAPI = (id) =>
  authFetch(`/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
export const markAllNotificationsReadAPI = () =>
  authFetch('/notifications/read-all', { method: 'PATCH' });
export const deleteNotificationAPI = (id) =>
  authFetch(`/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' });

// ─── Persistent Study Tools (Dashboard, Courses, Notes, Tasks, Exams, Sessions) ─
export const fetchDashboardSummaryAPI = () => authFetch('/study/dashboard-summary');

export const fetchCoursesAPI = () => authFetch('/study/courses');
export const createCourseAPI = (data) =>
  authFetch('/study/courses', { method: 'POST', body: JSON.stringify(data) });
export const updateCourseAPI = (id, data) =>
  authFetch(`/study/courses/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteCourseAPI = (id) =>
  authFetch(`/study/courses/${encodeURIComponent(id)}`, { method: 'DELETE' });

export const fetchNotesAPI = () => authFetch('/study/notes');
export const createNoteAPI = (data) =>
  authFetch('/study/notes', { method: 'POST', body: JSON.stringify(data) });
export const updateNoteAPI = (id, data) =>
  authFetch(`/study/notes/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteNoteAPI = (id) =>
  authFetch(`/study/notes/${encodeURIComponent(id)}`, { method: 'DELETE' });

export const fetchTasksAPI = () => authFetch('/study/tasks');
export const createTaskAPI = (data) =>
  authFetch('/study/tasks', { method: 'POST', body: JSON.stringify(data) });
export const updateTaskAPI = (id, data) =>
  authFetch(`/study/tasks/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteTaskAPI = (id) =>
  authFetch(`/study/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });

export const fetchExamsAPI = () => authFetch('/study/exams');
export const createExamAPI = (data) =>
  authFetch('/study/exams', { method: 'POST', body: JSON.stringify(data) });
export const updateExamAPI = (id, data) =>
  authFetch(`/study/exams/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteExamAPI = (id) =>
  authFetch(`/study/exams/${encodeURIComponent(id)}`, { method: 'DELETE' });

export const fetchSessionsAPI = () => authFetch('/study/sessions');
export const createSessionAPI = (data) =>
  authFetch('/study/sessions', { method: 'POST', body: JSON.stringify(data) });
export const updateSessionAPI = (id, data) =>
  authFetch(`/study/sessions/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteSessionAPI = (id) =>
  authFetch(`/study/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });

// ─── Image Gallery API (Authenticated) ───────────────────────────────────────
export const fetchImagesFromAPI = ({ category, favorites } = {}) =>
  safeCall(async () => {
    const params = new URLSearchParams();
    if (category && category !== 'All') params.append('category', category);
    if (favorites) params.append('favorites', 'true');
    const json = await authFetch(`/images${params.toString() ? `?${params.toString()}` : ''}`);
    return json.data || [];
  }, null);

export const uploadImageToAPI = async (formData) => {
  const json = await authFetch('/images', { method: 'POST', body: formData });
  return json.data;
};

export const toggleFavoriteAPI = (id) =>
  safeCall(async () => {
    const json = await authFetch(`/images/${encodeURIComponent(id)}/favorite`, { method: 'PUT' });
    return json.data;
  }, null);

export const deleteImageAPI = (id) =>
  safeCall(async () => {
    await authFetch(`/images/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return true;
  }, false);

// ─── AI Assistant APIs (Authenticated) ───────────────────────────────────────
export const sendAiChatAPI = ({ prompt, category, history, documentContext }) =>
  safeCall(async () => {
    const json = await authFetch('/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ prompt, category, history, documentContext })
    });
    return json.data;
  }, null);

export const summarizeDocumentAPI = ({ text, title }) =>
  safeCall(async () => {
    const json = await authFetch('/ai/summarize', {
      method: 'POST',
      body: JSON.stringify({ text, title })
    });
    return json.summary;
  }, null);

export const generateInsightsAPI = ({ topic }) =>
  safeCall(async () => {
    const json = await authFetch('/ai/insights', {
      method: 'POST',
      body: JSON.stringify({ topic })
    });
    return json.insights;
  }, null);

// ─── Projects & Documents APIs (Authenticated) ───────────────────────────────
export const fetchProjectsAPI = () =>
  safeCall(async () => {
    const json = await authFetch('/projects');
    return json.data;
  }, null);

export const createProjectAPI = (projectData) =>
  safeCall(async () => {
    const json = await authFetch('/projects', {
      method: 'POST',
      body: JSON.stringify(projectData)
    });
    return json.data;
  }, null);

export const deleteProjectAPI = (id) =>
  safeCall(async () => {
    await authFetch(`/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return true;
  }, false);

export const fetchDocumentsAPI = () =>
  safeCall(async () => {
    const json = await authFetch('/documents');
    return json.data;
  }, null);

export const uploadDocumentAPI = async (formData) => {
  const json = await authFetch('/documents/upload', { method: 'POST', body: formData });
  return json.data;
};

// Utility: format byte size cleanly
export const formatBytes = (bytes = 0) => {
  if (!bytes || bytes <= 0) return '0 KB';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = Number(bytes);
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(val >= 10 || idx === 0 ? 0 : 1)} ${units[idx]}`;
};

// ─── Innovation: StudyVerse Gamification ─────────────────────────────────────
export const fetchStudyVerseAPI = () => authFetch('/innovation/studyverse');
export const setWeeklyGoalAPI = (weekly_goal_xp) =>
  authFetch('/innovation/studyverse/weekly-goal', {
    method: 'PUT',
    body: JSON.stringify({ weekly_goal_xp })
  });

// ─── Innovation: Virtual Study Rooms ─────────────────────────────────────────
export const fetchRoomsAPI = () => authFetch('/innovation/rooms');
export const createRoomAPI = (data) =>
  authFetch('/innovation/rooms', { method: 'POST', body: JSON.stringify(data) });
export const updateRoomAPI = (id, data) =>
  authFetch(`/innovation/rooms/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteRoomAPI = (id) =>
  authFetch(`/innovation/rooms/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const inviteToRoomAPI = (id, friendUserId) =>
  authFetch(`/innovation/rooms/${encodeURIComponent(id)}/invite`, {
    method: 'POST',
    body: JSON.stringify({ friendUserId })
  });
export const joinRoomAPI = (id) =>
  authFetch(`/innovation/rooms/${encodeURIComponent(id)}/join`, { method: 'POST' });
export const leaveRoomAPI = (id) =>
  authFetch(`/innovation/rooms/${encodeURIComponent(id)}/leave`, { method: 'POST' });
export const addRoomResourceAPI = (id, fileId) =>
  authFetch(`/innovation/rooms/${encodeURIComponent(id)}/resources`, {
    method: 'POST',
    body: JSON.stringify({ fileId })
  });

// ─── Innovation: Skill Roadmaps ──────────────────────────────────────────────
export const fetchRoadmapsAPI = () => authFetch('/innovation/roadmaps');
export const createRoadmapAPI = (data) =>
  authFetch('/innovation/roadmaps', { method: 'POST', body: JSON.stringify(data) });
export const deleteRoadmapAPI = (id) =>
  authFetch(`/innovation/roadmaps/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const addRoadmapTopicAPI = (id, title) =>
  authFetch(`/innovation/roadmaps/${encodeURIComponent(id)}/topics`, {
    method: 'POST',
    body: JSON.stringify({ title })
  });
export const toggleRoadmapTopicAPI = (topicId) =>
  authFetch(`/innovation/roadmaps/topics/${encodeURIComponent(topicId)}/toggle`, { method: 'PATCH' });
export const deleteRoadmapTopicAPI = (topicId) =>
  authFetch(`/innovation/roadmaps/topics/${encodeURIComponent(topicId)}`, { method: 'DELETE' });

// ─── Innovation: Smart Exam Prep ─────────────────────────────────────────────
export const fetchExamPrepAPI = () => authFetch('/innovation/exam-prep');
export const generatePracticeQuizAPI = (data) =>
  authFetch('/innovation/exam-prep/quiz', { method: 'POST', body: JSON.stringify(data) });
export const submitQuizAttemptAPI = (data) =>
  authFetch('/innovation/exam-prep/attempts', { method: 'POST', body: JSON.stringify(data) });

// ─── Innovation: Campus Resource Hub ─────────────────────────────────────────
export const fetchCampusHubAPI = ({ q, category, sort, bookmarked } = {}) => {
  const params = new URLSearchParams();
  if (q) params.append('q', q);
  if (category && category !== 'All') params.append('category', category);
  if (sort) params.append('sort', sort);
  if (bookmarked) params.append('bookmarked', 'true');
  const qs = params.toString();
  return authFetch(`/innovation/campus-hub${qs ? `?${qs}` : ''}`);
};
export const toggleResourceBookmarkAPI = (fileId) =>
  authFetch(`/innovation/campus-hub/${encodeURIComponent(fileId)}/bookmark`, { method: 'POST' });
export const submitResourceReviewAPI = (fileId, rating, comment) =>
  authFetch(`/innovation/campus-hub/${encodeURIComponent(fileId)}/review`, {
    method: 'POST',
    body: JSON.stringify({ rating, comment })
  });
export const reportResourceAPI = (fileId, reason, details) =>
  authFetch(`/innovation/campus-hub/${encodeURIComponent(fileId)}/report`, {
    method: 'POST',
    body: JSON.stringify({ reason, details })
  });

// ─── Profile Avatar Upload & Removal ─────────────────────────────────────────
export const uploadMyAvatarAPI = (blob, filename = 'avatar.webp') => {
  const fd = new FormData();
  fd.append('avatar', blob, filename);
  return authFetch('/profiles/me/avatar', { method: 'POST', body: fd });
};
export const removeMyAvatarAPI = () =>
  authFetch('/profiles/me/avatar', { method: 'DELETE' });

// ─── AI Conversation Management (Database-Backed, Per-User) ──────────────────
export const fetchAiConversationsAPI = () => authFetch('/ai/conversations');
export const createAiConversationAPI = (title = 'New Conversation', category = 'Study Q&A') =>
  authFetch('/ai/conversations', { method: 'POST', body: JSON.stringify({ title, category }) });
export const renameAiConversationAPI = (id, title) =>
  authFetch(`/ai/conversations/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ title }) });
export const deleteAiConversationAPI = (id) =>
  authFetch(`/ai/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const fetchAiMessagesAPI = (id) =>
  authFetch(`/ai/conversations/${encodeURIComponent(id)}/messages`);
export const clearAiMessagesAPI = (id) =>
  authFetch(`/ai/conversations/${encodeURIComponent(id)}/messages`, { method: 'DELETE' });

// Strict throwing AI chat call (reports real errors instead of hiding them)
export const sendAiChatStrictAPI = ({ prompt, category, mode, history, documentContext, conversationId }) =>
  authFetch('/ai/chat', {
    method: 'POST',
    body: JSON.stringify({ prompt, category, mode, history, documentContext, conversationId })
  });

// ─── Innovation: AI Document Assistant ───────────────────────────────────────
export const fetchAiDocFilesAPI = () => authFetch('/ai-docs/files');
export const fetchAiDocHistoryAPI = (fileId) =>
  authFetch(`/ai-docs/${encodeURIComponent(fileId)}/history`);
export const analyzeAiDocAPI = (fileId, mode, question = '') =>
  authFetch(`/ai-docs/${encodeURIComponent(fileId)}/analyze`, {
    method: 'POST',
    body: JSON.stringify({ mode, question })
  });

import React, { useState, useEffect, useCallback } from 'react';
import { useResearch } from '../../context/ResearchContext';
import {
  fetchNotesAPI,
  createNoteAPI,
  updateNoteAPI,
  deleteNoteAPI,
  fetchCoursesAPI,
  sendAiChatStrictAPI
} from '../../services/api';
import {
  Pin, Archive, Trash2, Plus, Search, Clock, Bell, CheckCircle2,
  AlertCircle, Edit3, X, Sparkles, Star, Download, BookOpen
} from 'lucide-react';

const COLOR_PALETTES = [
  { name: 'Dark Glass', bg: 'var(--bg-3)', border: 'var(--border)' },
  { name: 'Amber Gold', bg: 'rgba(245,158,11,0.13)', border: 'rgba(245,158,11,0.38)' },
  { name: 'Emerald Green', bg: 'rgba(16,185,129,0.13)', border: 'rgba(16,185,129,0.38)' },
  { name: 'Indigo Blue', bg: 'rgba(99,102,241,0.13)', border: 'rgba(99,102,241,0.38)' },
  { name: 'Purple Sunset', bg: 'rgba(168,85,247,0.13)', border: 'rgba(168,85,247,0.38)' },
  { name: 'Rose Red', bg: 'rgba(128, 85, 246,0.13)', border: 'rgba(128, 85, 246,0.38)' },
  { name: 'Teal Ocean', bg: 'rgba(20,184,166,0.13)', border: 'rgba(20,184,166,0.38)' }
];

const CATEGORIES = ['All', 'General', 'Exam Prep', 'DSA', 'Assignments', 'Lecture Notes', 'Research'];

export const NotesManager = () => {
  const { showToast } = useResearch();

  const [notes, setNotes] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [activeTab, setActiveTab] = useState('all'); // all | favorites | pinned | reminders | archived
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedCourseId, setSelectedCourseId] = useState('All');

  // Modal state
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('General');
  const [courseId, setCourseId] = useState('');
  const [color, setColor] = useState('Dark Glass');
  const [isFavorite, setIsFavorite] = useState(false);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderDate, setReminderDate] = useState('');
  const [reminderTime, setReminderTime] = useState('18:00');
  const [reminderRepeat, setReminderRepeat] = useState('One-time');
  const [isSaving, setIsSaving] = useState(false);
  const [isAiEnhancing, setIsAiEnhancing] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [notesRes, coursesRes] = await Promise.all([
        fetchNotesAPI(),
        fetchCoursesAPI().catch(() => ({ data: [] }))
      ]);
      setNotes(notesRes.data || []);
      setCourses(coursesRes.data || []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const courseNameById = Object.fromEntries(courses.map((c) => [c.id, c.title]));

  const resetForm = () => {
    setTitle(''); setContent(''); setSubject(''); setCategory('General');
    setCourseId(''); setColor('Dark Glass'); setIsFavorite(false);
    setReminderEnabled(false); setReminderDate(''); setReminderTime('18:00');
    setReminderRepeat('One-time'); setEditingNoteId(null);
  };

  const openCreateModal = () => {
    resetForm();
    setShowNoteModal(true);
  };

  const openEditModal = (note) => {
    setEditingNoteId(note.id);
    setTitle(note.title || '');
    setContent(note.content || '');
    setSubject(note.subject || '');
    setCategory(note.category || 'General');
    setCourseId(note.course_id || '');
    setColor(note.color || 'Dark Glass');
    setIsFavorite(Boolean(note.is_favorite));
    setReminderEnabled(Boolean(note.reminder_enabled));
    setReminderDate(note.reminder_date || '');
    setReminderTime(note.reminder_time || '18:00');
    setReminderRepeat(note.reminder_repeat || 'One-time');
    setShowNoteModal(true);
  };

  const handleSaveNote = async (e) => {
    e.preventDefault();
    if (!title.trim() && !content.trim()) return;
    setIsSaving(true);
    const payload = {
      title: title.trim() || 'Untitled Note',
      content: content.trim(),
      subject: subject.trim() || category,
      category,
      course_id: courseId || null,
      color,
      is_favorite: isFavorite,
      reminder_enabled: reminderEnabled,
      reminder_date: reminderEnabled && reminderDate ? reminderDate : null,
      reminder_time: reminderEnabled ? reminderTime : null,
      reminder_repeat: reminderRepeat
    };

    try {
      if (editingNoteId) {
        const res = await updateNoteAPI(editingNoteId, payload);
        setNotes((prev) => prev.map((n) => (n.id === editingNoteId ? res.data : n)));
        showToast('Note updated!', 'success');
      } else {
        const res = await createNoteAPI(payload);
        setNotes((prev) => [res.data, ...prev]);
        showToast('Note created!', 'success');
      }
      setShowNoteModal(false);
      resetForm();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleField = async (note, field) => {
    const nextVal = !note[field];
    setNotes((prev) => prev.map((n) => (n.id === note.id ? { ...n, [field]: nextVal } : n)));
    try {
      await updateNoteAPI(note.id, { [field]: nextVal });
      if (field === 'is_favorite') {
        showToast(nextVal ? 'Added to Favourites!' : 'Removed from Favourites.', 'info');
      }
    } catch (err) {
      setNotes((prev) => prev.map((n) => (n.id === note.id ? { ...n, [field]: !nextVal } : n)));
      showToast(err.message, 'error');
    }
  };

  const handleDeleteNote = async (id) => {
    try {
      await deleteNoteAPI(id);
      setNotes((prev) => prev.filter((n) => n.id !== id));
      showToast('Note deleted.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDownloadNote = (note) => {
    const header = `# ${note.title}\nSubject: ${note.subject || note.category}\n${note.course_id && courseNameById[note.course_id] ? `Course: ${courseNameById[note.course_id]}\n` : ''}Date: ${new Date(note.created_at).toLocaleDateString()}\n\n`;
    const blob = new Blob([header + (note.content || '')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(note.title || 'note').replace(/[^a-z0-9-_]+/gi, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAiAction = async (actionType) => {
    if (!title.trim() && !content.trim()) {
      showToast('Enter a note title or content first!', 'error');
      return;
    }
    setIsAiEnhancing(true);
    const name = title || 'Study Note';
    const prompt =
      actionType === 'summarize'
        ? `Provide a concise study summary and 3 key revision bullet points for "${name}":\n\n${content}`
        : actionType === 'expand'
        ? `Give a clear, structured academic explanation with exam tips for "${name}":\n\n${content}`
        : `Generate 3 practice quiz questions with answers based on "${name}":\n\n${content}`;

    try {
      const res = await sendAiChatStrictAPI({ prompt, category: 'Study Notes AI' });
      if (res?.data?.response) {
        setContent((prev) => (prev ? `${prev}\n\n---\n${res.data.response}` : res.data.response));
        showToast('AI enhancement added to your note!', 'success');
      } else {
        showToast('AI returned an empty response.', 'error');
      }
    } catch (err) {
      showToast(err.message || 'AI service unavailable right now.', 'error');
    } finally {
      setIsAiEnhancing(false);
    }
  };

  const nowStr = new Date().toISOString().split('T')[0];

  const filteredNotes = notes.filter((n) => {
    if (selectedCategory !== 'All' && n.category !== selectedCategory) return false;
    if (selectedCourseId !== 'All' && n.course_id !== selectedCourseId) return false;
    const q = searchQuery.toLowerCase().trim();
    if (q) {
      const hay = `${n.title} ${n.content} ${n.subject || ''} ${n.category || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (activeTab === 'archived') return n.is_archived;
    if (n.is_archived) return false;
    if (activeTab === 'favorites') return n.is_favorite;
    if (activeTab === 'pinned') return n.is_pinned;
    if (activeTab === 'reminders') return n.reminder_enabled;
    return true;
  });

  const pinnedNotes = filteredNotes.filter((n) => n.is_pinned);
  const otherNotes = filteredNotes.filter((n) => !n.is_pinned);
  const overdueReminders = notes.filter((n) => n.reminder_enabled && n.reminder_date && n.reminder_date < nowStr && !n.is_archived);
  const favoritesCount = notes.filter((n) => n.is_favorite && !n.is_archived).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header Banner */}
      <div
        className="glass-panel"
        style={{
          padding: '1.5rem 1.75rem', borderRadius: '24px',
          background: 'linear-gradient(135deg, rgba(245,158,11,0.12) 0%, rgba(128, 85, 246,0.1) 100%)',
          border: '1px solid rgba(245,158,11,0.22)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem'
        }}
      >
        <div>
          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '1px' }}>
            Account-Private Notes
          </span>
          <h2 style={{ fontSize: '1.45rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginTop: '0.2rem' }}>
            Study Notes, Courses & Favourites
          </h2>
          <p style={{ color: 'var(--text-2)', fontSize: '0.86rem', marginTop: '0.25rem' }}>
            Organize notes by course & subject, star your favourites, download as Markdown, and set reminders.
          </p>
        </div>

        <button type="button" className="pinterest-btn" onClick={openCreateModal} style={{ borderRadius: '12px' }}>
          <Plus size={18} /> New Note
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
        {[
          { id: 'all', label: 'All Notes' },
          { id: 'favorites', label: `Favourites (${favoritesCount})` },
          { id: 'pinned', label: `Pinned (${notes.filter((n) => n.is_pinned && !n.is_archived).length})` },
          { id: 'reminders', label: `Reminders (${notes.filter((n) => n.reminder_enabled && !n.is_archived).length})` },
          { id: 'archived', label: 'Archived' }
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`category-pill ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
            style={{ fontSize: '0.8rem', padding: '0.45rem 0.95rem' }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search & Course / Category Filter Bar */}
      <div className="glass-panel" style={{ padding: '0.9rem 1rem', borderRadius: '18px', display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <Search size={16} style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} />
          <input
            type="search"
            className="form-input"
            placeholder="Search notes by title, subject, or content..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingLeft: '2.6rem', paddingTop: '0.6rem', paddingBottom: '0.6rem', borderRadius: '12px' }}
          />
        </div>
        <select
          className="form-select"
          value={selectedCourseId}
          onChange={(e) => setSelectedCourseId(e.target.value)}
          style={{ width: 'auto', minWidth: '170px', paddingTop: '0.6rem', paddingBottom: '0.6rem', borderRadius: '12px' }}
        >
          <option value="All">All Courses</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <select
          className="form-select"
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          style={{ width: 'auto', minWidth: '150px', paddingTop: '0.6rem', paddingBottom: '0.6rem', borderRadius: '12px' }}
        >
          {CATEGORIES.map((c) => <option key={c} value={c}>{c === 'All' ? 'All Categories' : c}</option>)}
        </select>
      </div>

      {overdueReminders.length > 0 && activeTab !== 'archived' && (
        <div className="glass-panel" style={{ padding: '0.9rem 1.15rem', borderRadius: '16px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <AlertCircle size={18} color="#ef4444" />
            <span style={{ fontWeight: 700, fontSize: '0.86rem', color: '#ef4444' }}>
              {overdueReminders.length} overdue reminder{overdueReminders.length > 1 ? 's' : ''}
            </span>
          </div>
          <button type="button" className="btn-secondary" style={{ fontSize: '0.76rem', padding: '0.35rem 0.75rem' }} onClick={() => setActiveTab('reminders')}>
            Review Reminders
          </button>
        </div>
      )}

      {errorMsg && (
        <div style={{ padding: '0.85rem 1.1rem', borderRadius: '14px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', fontSize: '0.85rem', fontWeight: 600 }}>
          {errorMsg}
        </div>
      )}

      {/* Notes Grid */}
      {loading ? (
        <div className="empty-state"><div className="spinner" /></div>
      ) : filteredNotes.length === 0 ? (
        <div className="glass-panel empty-state" style={{ borderRadius: '22px' }}>
          <div className="empty-state-icon"><Edit3 size={30} /></div>
          <h4 style={{ fontWeight: 800 }}>No notes found</h4>
          <p style={{ color: 'var(--text-2)', fontSize: '0.85rem', maxWidth: '320px' }}>
            {activeTab === 'favorites'
              ? 'Star any note to keep it pinned in your Favourites.'
              : 'Click "New Note" to save lecture summaries, formulas, or exam reminders.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {activeTab === 'all' && pinnedNotes.length > 0 && (
            <div>
              <h4 style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-3)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '0.7rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <Pin size={13} color="#f59e0b" /> Pinned ({pinnedNotes.length})
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: '1rem' }}>
                {pinnedNotes.map((note) => (
                  <NoteCard
                    key={note.id}
                    note={note}
                    courseName={note.course_id ? courseNameById[note.course_id] : ''}
                    onEdit={openEditModal}
                    onToggle={handleToggleField}
                    onDelete={handleDeleteNote}
                    onDownload={handleDownloadNote}
                  />
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: '1rem' }}>
            {(activeTab === 'all' ? otherNotes : filteredNotes).map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                courseName={note.course_id ? courseNameById[note.course_id] : ''}
                onEdit={openEditModal}
                onToggle={handleToggleField}
                onDelete={handleDeleteNote}
                onDownload={handleDownloadNote}
              />
            ))}
          </div>
        </div>
      )}

      {/* Create/Edit Note Modal */}
      {showNoteModal && (
        <div className="modal-backdrop" onClick={() => setShowNoteModal(false)}>
          <div className="modal-content" style={{ maxWidth: '580px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{editingNoteId ? 'Edit Note' : 'Create Study Note'}</h3>
              <button type="button" className="close-btn" onClick={() => setShowNoteModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveNote} className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
              <input
                type="text"
                className="form-input"
                placeholder="Note title..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={{ fontWeight: 700, fontSize: '1rem' }}
                required
                autoFocus
              />
              <textarea
                className="form-textarea"
                rows={6}
                placeholder="Write lecture notes, key formulas, or revision checklists..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />

              <div className="two-col-grid">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Course</label>
                  <select className="form-select" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                    <option value="">No specific course</option>
                    {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Subject</label>
                  <input className="form-input" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Dynamic Programming" />
                </div>
              </div>

              <div className="two-col-grid">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Category</label>
                  <select className="form-select" value={category} onChange={(e) => setCategory(e.target.value)}>
                    {CATEGORIES.filter((c) => c !== 'All').map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Card Color</label>
                  <select className="form-select" value={color} onChange={(e) => setColor(e.target.value)}>
                    {COLOR_PALETTES.map((cp) => <option key={cp.name} value={cp.name}>{cp.name}</option>)}
                  </select>
                </div>
              </div>

              {/* Reminder Box */}
              <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)', borderRadius: '14px', padding: '0.9rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: reminderEnabled ? '0.7rem' : 0 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, fontSize: '0.85rem' }}>
                    <Bell size={15} color="#f59e0b" /> Scheduled Reminder
                  </span>
                  <input type="checkbox" checked={reminderEnabled} onChange={(e) => setReminderEnabled(e.target.checked)} style={{ accentColor: '#f59e0b' }} />
                </div>
                {reminderEnabled && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
                    <input type="date" className="form-input" value={reminderDate} onChange={(e) => setReminderDate(e.target.value)} required />
                    <input type="time" className="form-input" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} />
                    <select className="form-select" value={reminderRepeat} onChange={(e) => setReminderRepeat(e.target.value)}>
                      <option value="One-time">One-time</option>
                      <option value="Daily">Daily</option>
                      <option value="Weekly">Weekly</option>
                    </select>
                  </div>
                )}
              </div>

              {/* AI Helper Bar */}
              <div style={{ background: 'rgba(128, 85, 246,0.06)', border: '1px solid rgba(128, 85, 246,0.2)', borderRadius: '14px', padding: '0.8rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.45rem' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--red)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Sparkles size={13} /> AI Note Enhancer
                  </span>
                  {isAiEnhancing && <span style={{ fontSize: '0.72rem', color: 'var(--text-3)' }}>Generating…</span>}
                </div>
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <button type="button" className="btn-secondary" style={{ fontSize: '0.74rem', padding: '0.32rem 0.65rem' }} disabled={isAiEnhancing} onClick={() => handleAiAction('summarize')}>Summarize</button>
                  <button type="button" className="btn-secondary" style={{ fontSize: '0.74rem', padding: '0.32rem 0.65rem' }} disabled={isAiEnhancing} onClick={() => handleAiAction('expand')}>Expand & Explain</button>
                  <button type="button" className="btn-secondary" style={{ fontSize: '0.74rem', padding: '0.32rem 0.65rem' }} disabled={isAiEnhancing} onClick={() => handleAiAction('quiz')}>Quiz Questions</button>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginTop: '0.25rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', cursor: 'pointer' }}>
                  <input type="checkbox" checked={isFavorite} onChange={(e) => setIsFavorite(e.target.checked)} style={{ accentColor: '#f59e0b' }} />
                  Mark as Favourite
                </label>
                <div style={{ display: 'flex', gap: '0.6rem' }}>
                  <button type="button" className="btn-secondary" onClick={() => setShowNoteModal(false)}>Cancel</button>
                  <button type="submit" className="pinterest-btn" disabled={isSaving} style={{ borderRadius: '12px' }}>
                    <CheckCircle2 size={16} /> {isSaving ? 'Saving…' : 'Save Note'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

const NoteCard = ({ note, courseName, onEdit, onToggle, onDelete, onDownload }) => {
  const palette = COLOR_PALETTES.find((p) => p.name === note.color) || COLOR_PALETTES[0];
  const nowStr = new Date().toISOString().split('T')[0];
  const isOverdue = note.reminder_enabled && note.reminder_date && note.reminder_date < nowStr;

  return (
    <div
      style={{
        background: palette.bg,
        border: `1px solid ${palette.border}`,
        borderRadius: '20px',
        padding: '1.15rem',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '0.75rem'
      }}
    >
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.4rem', marginBottom: '0.35rem' }}>
          <h4 onClick={() => onEdit(note)} style={{ fontSize: '0.96rem', fontWeight: 800, cursor: 'pointer', flex: 1 }}>
            {note.title}
          </h4>
          <div style={{ display: 'flex', gap: '0.2rem' }}>
            <button
              type="button"
              onClick={() => onToggle(note, 'is_favorite')}
              style={{ background: 'none', border: 'none', color: note.is_favorite ? '#f59e0b' : 'var(--text-3)', cursor: 'pointer', padding: '2px' }}
              title="Toggle Favourite"
            >
              <Star size={15} fill={note.is_favorite ? '#f59e0b' : 'none'} />
            </button>
            <button
              type="button"
              onClick={() => onToggle(note, 'is_pinned')}
              style={{ background: 'none', border: 'none', color: note.is_pinned ? '#f59e0b' : 'var(--text-3)', cursor: 'pointer', padding: '2px' }}
              title="Toggle Pin"
            >
              <Pin size={15} fill={note.is_pinned ? '#f59e0b' : 'none'} />
            </button>
          </div>
        </div>

        <p
          onClick={() => onEdit(note)}
          style={{
            fontSize: '0.82rem', color: 'var(--text-2)', lineHeight: 1.55,
            whiteSpace: 'pre-line', cursor: 'pointer',
            display: '-webkit-box', WebkitLineClamp: 5, WebkitBoxOrient: 'vertical', overflow: 'hidden'
          }}
        >
          {note.content}
        </p>
      </div>

      <div>
        {note.reminder_enabled && note.reminder_date && (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.7rem', fontWeight: 700, padding: '0.2rem 0.55rem', borderRadius: '99px', marginBottom: '0.5rem', background: isOverdue ? 'rgba(239,68,68,0.18)' : 'rgba(245,158,11,0.18)', color: isOverdue ? '#ef4444' : '#f59e0b' }}>
            <Clock size={11} /> {isOverdue ? 'Overdue: ' : ''}{note.reminder_date} {note.reminder_time || ''}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', paddingTop: '0.55rem', borderTop: `1px solid ${palette.border}`, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
            <span className="status-badge" style={{ background: 'rgba(255,255,255,0.08)', color: 'var(--text-2)' }}>
              {note.subject || note.category}
            </span>
            {courseName && (
              <span className="status-badge" style={{ background: 'rgba(99,102,241,0.16)', color: '#818cf8' }}>
                <BookOpen size={10} /> {courseName}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: '0.3rem' }}>
            <button type="button" onClick={() => onDownload(note)} style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', padding: '2px' }} title="Download .md">
              <Download size={14} />
            </button>
            <button type="button" onClick={() => onToggle(note, 'is_archived')} style={{ background: 'none', border: 'none', color: note.is_archived ? '#10b981' : 'var(--text-3)', cursor: 'pointer', padding: '2px' }} title="Archive">
              <Archive size={14} />
            </button>
            <button type="button" onClick={() => onDelete(note.id)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '2px' }} title="Delete">
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

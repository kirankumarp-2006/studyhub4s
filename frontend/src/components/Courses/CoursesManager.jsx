import React, { useState, useEffect, useCallback } from 'react';
import { useResearch } from '../../context/ResearchContext';
import { fetchCoursesAPI, createCourseAPI, updateCourseAPI, deleteCourseAPI } from '../../services/api';
import { BookOpen, Plus, Trash2, X, GraduationCap } from 'lucide-react';

const COURSE_COLORS = ['#6366f1', '#8055F6', '#10b981', '#0ea5e9', '#f59e0b', '#a855f7'];

export const CoursesManager = () => {
  const { showToast } = useResearch();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [showModal, setShowModal] = useState(false);

  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [instructor, setInstructor] = useState('');
  const [semester, setSemester] = useState('');
  const [credits, setCredits] = useState(3);
  const [color, setColor] = useState(COURSE_COLORS[0]);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetchCoursesAPI();
      setCourses(res.data || []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      const res = await createCourseAPI({ title, code, instructor, semester, credits: Number(credits), color });
      setCourses((prev) => [res.data, ...prev]);
      showToast(`Added course "${title}"!`, 'success');
      setTitle(''); setCode(''); setInstructor(''); setSemester(''); setCredits(3);
      setShowModal(false);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleProgressChange = async (course, progress) => {
    setCourses((prev) => prev.map((c) => (c.id === course.id ? { ...c, progress } : c)));
    try {
      await updateCourseAPI(course.id, { progress });
    } catch (err) {
      showToast(err.message, 'error');
      loadCourses();
    }
  };

  const handleDelete = async (course) => {
    try {
      await deleteCourseAPI(course.id);
      setCourses((prev) => prev.filter((c) => c.id !== course.id));
      showToast(`Removed course "${course.title}".`, 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div
        className="glass-panel"
        style={{
          padding: '1.5rem 1.75rem', borderRadius: '24px',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem',
          background: 'linear-gradient(135deg, rgba(99,102,241,0.12) 0%, rgba(16,185,129,0.1) 100%)',
          border: '1px solid rgba(99,102,241,0.25)'
        }}
      >
        <div>
          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#818cf8', textTransform: 'uppercase', letterSpacing: '1px' }}>
            Course Workspace
          </span>
          <h2 style={{ fontSize: '1.45rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginTop: '0.2rem' }}>
            My Courses & Progress
          </h2>
          <p style={{ color: 'var(--text-2)', fontSize: '0.86rem', marginTop: '0.25rem' }}>
            Organize your semester subjects, track completion progress, and categorize notes & files.
          </p>
        </div>
        <button type="button" className="pinterest-btn" style={{ borderRadius: '12px' }} onClick={() => setShowModal(true)}>
          <Plus size={17} /> Add Course
        </button>
      </div>

      {errorMsg && (
        <div style={{ padding: '0.85rem 1.1rem', borderRadius: '14px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', fontSize: '0.85rem', fontWeight: 600 }}>
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="empty-state"><div className="spinner" /></div>
      ) : courses.length === 0 ? (
        <div className="glass-panel empty-state" style={{ borderRadius: '20px' }}>
          <div className="empty-state-icon"><BookOpen size={30} /></div>
          <h4 style={{ fontWeight: 800 }}>No courses added yet</h4>
          <p style={{ color: 'var(--text-2)', fontSize: '0.85rem', maxWidth: '340px' }}>
            Add your current semester subjects so you can link notes, study tasks, and exams.
          </p>
          <button type="button" className="pinterest-btn" style={{ borderRadius: '12px' }} onClick={() => setShowModal(true)}>
            <Plus size={16} /> Add First Course
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '1rem' }}>
          {courses.map((course) => (
            <div
              key={course.id}
              className="glass-panel"
              style={{
                padding: '1.35rem', borderRadius: '20px',
                borderTop: `4px solid ${course.color || '#6366f1'}`,
                display: 'flex', flexDirection: 'column', gap: '0.85rem'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                <div>
                  {course.code && (
                    <span className="status-badge" style={{ background: `${course.color || '#6366f1'}22`, color: course.color || '#818cf8', marginBottom: '0.35rem' }}>
                      {course.code}
                    </span>
                  )}
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 800 }}>{course.title}</h3>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-2)', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <GraduationCap size={13} /> {[course.instructor, course.semester, `${course.credits || 0} credits`].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <button type="button" onClick={() => handleDelete(course)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '4px' }} title="Delete course">
                  <Trash2 size={15} />
                </button>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                  <span style={{ color: 'var(--text-2)' }}>Progress</span>
                  <span>{course.progress || 0}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={course.progress || 0}
                  onChange={(e) => handleProgressChange(course, Number(e.target.value))}
                  style={{ width: '100%', accentColor: course.color || '#6366f1', cursor: 'pointer' }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal-content" style={{ maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Add Course</h3>
              <button type="button" className="close-btn" onClick={() => setShowModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleCreate} className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Course Title *</label>
                <input className="form-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Database Management Systems" required />
              </div>
              <div className="two-col-grid">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Course Code</label>
                  <input className="form-input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. CS301" />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Credits</label>
                  <input className="form-input" type="number" min={0} max={12} value={credits} onChange={(e) => setCredits(e.target.value)} />
                </div>
              </div>
              <div className="two-col-grid">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Instructor</label>
                  <input className="form-input" value={instructor} onChange={(e) => setInstructor(e.target.value)} placeholder="Prof. Sharma" />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Semester</label>
                  <input className="form-input" value={semester} onChange={(e) => setSemester(e.target.value)} placeholder="Sem 5" />
                </div>
              </div>
              <div>
                <label className="form-label">Accent Color</label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  {COURSE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      style={{
                        width: '28px', height: '28px', borderRadius: '50%', background: c, border: color === c ? '3px solid #fff' : 'none', cursor: 'pointer'
                      }}
                    />
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.25rem' }}>
                <button type="button" className="btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="pinterest-btn" style={{ borderRadius: '12px' }}>Add Course</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

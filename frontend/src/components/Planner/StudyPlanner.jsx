import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useResearch } from '../../context/ResearchContext';
import {
  fetchTasksAPI, createTaskAPI, updateTaskAPI, deleteTaskAPI,
  fetchExamsAPI, createExamAPI, updateExamAPI, deleteExamAPI,
  fetchSessionsAPI, createSessionAPI, updateSessionAPI, deleteSessionAPI,
  sendAiChatStrictAPI
} from '../../services/api';
import {
  Calendar, Clock, CheckCircle2, Plus, Trash2, Sparkles, Check,
  GraduationCap, Target, X
} from 'lucide-react';

export const StudyPlanner = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useResearch();

  const initialTab = searchParams.get('tab') || 'tasks';
  const [activeTab, setActiveTab] = useState(
    ['tasks', 'schedule', 'exams', 'ai-plan'].includes(initialTab) ? initialTab : 'tasks'
  );

  const [tasks, setTasks] = useState([]);
  const [exams, setExams] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Task Form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubject, setTaskSubject] = useState('');
  const [taskDue, setTaskDue] = useState('');
  const [taskPriority, setTaskPriority] = useState('medium');

  // Exam Form
  const [examTitle, setExamTitle] = useState('');
  const [examSubject, setExamSubject] = useState('');
  const [examDate, setExamDate] = useState('');
  const [examTime, setExamTime] = useState('');
  const [examLocation, setExamLocation] = useState('');

  // Session Form
  const [sessionTitle, setSessionTitle] = useState('');
  const [sessionSubject, setSessionSubject] = useState('');
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().split('T')[0]);
  const [sessionTime, setSessionTime] = useState('18:00');
  const [sessionDuration, setSessionDuration] = useState(60);

  // Schedule View toggle
  const [scheduleRange, setScheduleRange] = useState('week'); // daily | week

  // AI Plan Generator
  const [daysLeft, setDaysLeft] = useState(14);
  const [dailyHours, setDailyHours] = useState(4);
  const [subjectsInput, setSubjectsInput] = useState('');
  const [aiPlan, setAiPlan] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [tRes, eRes, sRes] = await Promise.all([
        fetchTasksAPI(),
        fetchExamsAPI(),
        fetchSessionsAPI()
      ]);
      setTasks(tRes.data || []);
      setExams(eRes.data || []);
      setSessions(sRes.data || []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const changeTab = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  // Tasks handlers
  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    try {
      const res = await createTaskAPI({
        title: taskTitle.trim(),
        subject: taskSubject.trim() || 'General',
        due_date: taskDue || null,
        priority: taskPriority,
        status: 'Pending'
      });
      setTasks((prev) => [res.data, ...prev]);
      setTaskTitle(''); setTaskSubject(''); setTaskDue(''); setTaskPriority('medium');
      showToast('Task added!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleTaskStatus = async (task, status) => {
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status } : t)));
    try {
      await updateTaskAPI(task.id, { status });
    } catch (err) {
      showToast(err.message, 'error');
      loadAll();
    }
  };

  const handleDeleteTask = async (id) => {
    try {
      await deleteTaskAPI(id);
      setTasks((prev) => prev.filter((t) => t.id !== id));
      showToast('Task removed.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Exams handlers
  const handleAddExam = async (e) => {
    e.preventDefault();
    if (!examTitle.trim() || !examDate) return;
    try {
      const res = await createExamAPI({
        title: examTitle.trim(),
        subject: examSubject.trim(),
        exam_date: examDate,
        exam_time: examTime,
        location: examLocation.trim(),
        readiness: 20
      });
      setExams((prev) => [...prev, res.data].sort((a, b) => a.exam_date.localeCompare(b.exam_date)));
      setExamTitle(''); setExamSubject(''); setExamDate(''); setExamTime(''); setExamLocation('');
      showToast('Exam scheduled!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleExamReadiness = async (exam, readiness) => {
    const prevVal = exam.readiness;
    setExams((prev) => prev.map((ex) => (ex.id === exam.id ? { ...ex, readiness } : ex)));
    try {
      await updateExamAPI(exam.id, { readiness });
    } catch (err) {
      setExams((prev) => prev.map((ex) => (ex.id === exam.id ? { ...ex, readiness: prevVal } : ex)));
      showToast(err.message, 'error');
    }
  };

  const handleDeleteExam = async (id) => {
    try {
      await deleteExamAPI(id);
      setExams((prev) => prev.filter((e) => e.id !== id));
      showToast('Exam deleted.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Study Session handlers
  const handleAddSession = async (e) => {
    e.preventDefault();
    if (!sessionTitle.trim() || !sessionDate) return;
    try {
      const res = await createSessionAPI({
        title: sessionTitle.trim(),
        subject: sessionSubject.trim() || 'General',
        session_date: sessionDate,
        start_time: sessionTime,
        duration_minutes: Number(sessionDuration) || 60
      });
      setSessions((prev) => [...prev, res.data].sort((a, b) => `${a.session_date}${a.start_time}`.localeCompare(`${b.session_date}${b.start_time}`)));
      setSessionTitle(''); setSessionSubject('');
      showToast('Study session scheduled!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleSession = async (sess) => {
    const next = !sess.completed;
    setSessions((prev) => prev.map((s) => (s.id === sess.id ? { ...s, completed: next } : s)));
    try {
      await updateSessionAPI(sess.id, { completed: next });
    } catch (err) {
      showToast(err.message, 'error');
      loadAll();
    }
  };

  const handleDeleteSession = async (id) => {
    try {
      await deleteSessionAPI(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      showToast('Study session removed.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // AI Plan generator
  const handleGenerateAiPlan = async (e) => {
    e.preventDefault();
    setIsGenerating(true);
    try {
      const prompt = `Create a structured ${daysLeft}-day exam study schedule with ${dailyHours} study hours per day for these subjects: ${subjectsInput || 'Core Engineering Subjects'}. Include daily goals, weekly milestones, revision days, and mock tests.`;
      const res = await sendAiChatStrictAPI({ prompt, category: 'Study Planner' });
      if (res?.data?.response) {
        setAiPlan(res.data.response);
        showToast('AI Study Plan generated!', 'success');
      } else {
        showToast('AI returned an empty study plan. Please try again.', 'error');
      }
    } catch (err) {
      showToast(err.message || 'AI service unavailable right now.', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
  const pendingTasks = tasks.length - completedTasks;
  const progressPct = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0;

  const todayStr = new Date().toISOString().split('T')[0];
  const weekEndDate = new Date();
  weekEndDate.setDate(weekEndDate.getDate() + 7);
  const weekEndStr = weekEndDate.toISOString().split('T')[0];

  const visibleSessions = sessions.filter((s) =>
    scheduleRange === 'daily'
      ? s.session_date === todayStr
      : s.session_date >= todayStr && s.session_date <= weekEndStr
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Progress Overview */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.9rem' }}>
        <div className="glass-panel" style={{ padding: '1.15rem', borderRadius: '18px' }}>
          <div style={{ fontSize: '0.73rem', color: 'var(--text-3)', fontWeight: 700, textTransform: 'uppercase' }}>Progress</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#10b981', margin: '0.15rem 0' }}>{progressPct}%</div>
          <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.08)', borderRadius: '99px', overflow: 'hidden' }}>
            <div style={{ width: `${progressPct}%`, height: '100%', background: '#10b981', transition: 'width 0.35s' }} />
          </div>
        </div>
        <div className="glass-panel" style={{ padding: '1.15rem', borderRadius: '18px' }}>
          <div style={{ fontSize: '0.73rem', color: 'var(--text-3)', fontWeight: 700, textTransform: 'uppercase' }}>Completed Tasks</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>{completedTasks} / {tasks.length}</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.15rem', borderRadius: '18px' }}>
          <div style={{ fontSize: '0.73rem', color: 'var(--text-3)', fontWeight: 700, textTransform: 'uppercase' }}>Pending Tasks</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#f59e0b' }}>{pendingTasks}</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.15rem', borderRadius: '18px' }}>
          <div style={{ fontSize: '0.73rem', color: 'var(--text-3)', fontWeight: 700, textTransform: 'uppercase' }}>Upcoming Exams</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#8055F6' }}>{exams.filter((e) => e.exam_date >= todayStr).length}</div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
        {[
          { id: 'tasks', label: `Tasks (${pendingTasks} pending)`, icon: Target },
          { id: 'schedule', label: 'Daily / Weekly Schedule', icon: Clock },
          { id: 'exams', label: `Exams (${exams.length})`, icon: GraduationCap },
          { id: 'ai-plan', label: 'AI Plan Generator', icon: Sparkles }
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`category-pill ${activeTab === id ? 'active' : ''}`}
            onClick={() => changeTab(id)}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div style={{ padding: '0.85rem 1.1rem', borderRadius: '14px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', fontSize: '0.85rem', fontWeight: 600 }}>
          {errorMsg}
        </div>
      )}

      {/* ── TASKS TAB ── */}
      {activeTab === 'tasks' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <form onSubmit={handleAddTask} className="glass-panel" style={{ padding: '1.15rem', borderRadius: '18px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.7rem', alignItems: 'end' }}>
            <div>
              <label className="form-label">Task Title *</label>
              <input className="form-input" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="e.g. Revise Graph BFS/DFS" required />
            </div>
            <div>
              <label className="form-label">Subject</label>
              <input className="form-input" value={taskSubject} onChange={(e) => setTaskSubject(e.target.value)} placeholder="e.g. DSA" />
            </div>
            <div>
              <label className="form-label">Due Date</label>
              <input type="date" className="form-input" value={taskDue} onChange={(e) => setTaskDue(e.target.value)} />
            </div>
            <div>
              <label className="form-label">Priority</label>
              <select className="form-select" value={taskPriority} onChange={(e) => setTaskPriority(e.target.value)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <button type="submit" className="pinterest-btn" style={{ justifyContent: 'center', borderRadius: '12px', height: '44px' }}>
              <Plus size={16} /> Add Task
            </button>
          </form>

          {loading ? (
            <div className="empty-state"><div className="spinner" /></div>
          ) : tasks.length === 0 ? (
            <div className="glass-panel empty-state" style={{ borderRadius: '20px' }}>
              <div className="empty-state-icon"><Target size={28} /></div>
              <h4 style={{ fontWeight: 800 }}>No study tasks yet</h4>
              <p style={{ color: 'var(--text-2)', fontSize: '0.85rem' }}>Add your first task above to start tracking deadlines and progress.</p>
            </div>
          ) : (
            <div className="glass-panel" style={{ padding: '1.15rem', borderRadius: '20px', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {tasks.map((task) => (
                <div
                  key={task.id}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem',
                    padding: '0.85rem 1rem', borderRadius: '14px',
                    background: task.status === 'Completed' ? 'rgba(16,185,129,0.08)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${task.status === 'Completed' ? 'rgba(16,185,129,0.28)' : 'var(--border)'}`
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                    <button
                      type="button"
                      onClick={() => handleTaskStatus(task, task.status === 'Completed' ? 'Pending' : 'Completed')}
                      style={{
                        width: '24px', height: '24px', borderRadius: '50%', flexShrink: 0, cursor: 'pointer',
                        background: task.status === 'Completed' ? '#10b981' : 'transparent',
                        border: task.status === 'Completed' ? 'none' : '2px solid var(--text-3)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff'
                      }}
                    >
                      {task.status === 'Completed' && <Check size={14} />}
                    </button>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', textDecoration: task.status === 'Completed' ? 'line-through' : 'none', color: task.status === 'Completed' ? 'var(--text-3)' : 'var(--text-1)' }}>
                        {task.title}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-3)' }}>
                        {task.subject} {task.due_date ? `· Due ${task.due_date}` : ''} · Priority: {task.priority}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                    {['Pending', 'In Progress', 'Completed'].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleTaskStatus(task, st)}
                        style={{
                          fontSize: '0.7rem', padding: '0.25rem 0.6rem', borderRadius: '99px', cursor: 'pointer', fontWeight: 700,
                          border: task.status === st ? 'none' : '1px solid var(--border)',
                          background: task.status === st ? (st === 'Completed' ? '#10b981' : st === 'In Progress' ? '#8055F6' : '#f59e0b') : 'transparent',
                          color: task.status === st ? '#fff' : 'var(--text-3)'
                        }}
                      >
                        {st}
                      </button>
                    ))}
                    <button type="button" onClick={() => handleDeleteTask(task.id)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '4px' }}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── SCHEDULE TAB (DAILY & WEEKLY) ── */}
      {activeTab === 'schedule' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <form onSubmit={handleAddSession} className="glass-panel" style={{ padding: '1.15rem', borderRadius: '18px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.7rem', alignItems: 'end' }}>
            <div>
              <label className="form-label">Study Session *</label>
              <input className="form-input" value={sessionTitle} onChange={(e) => setSessionTitle(e.target.value)} placeholder="e.g. OS Scheduling Practice" required />
            </div>
            <div>
              <label className="form-label">Subject</label>
              <input className="form-input" value={sessionSubject} onChange={(e) => setSessionSubject(e.target.value)} placeholder="e.g. Operating Systems" />
            </div>
            <div>
              <label className="form-label">Date *</label>
              <input type="date" className="form-input" value={sessionDate} onChange={(e) => setSessionDate(e.target.value)} required />
            </div>
            <div>
              <label className="form-label">Start Time</label>
              <input type="time" className="form-input" value={sessionTime} onChange={(e) => setSessionTime(e.target.value)} />
            </div>
            <div>
              <label className="form-label">Minutes</label>
              <input type="number" min={15} max={360} className="form-input" value={sessionDuration} onChange={(e) => setSessionDuration(e.target.value)} />
            </div>
            <button type="submit" className="pinterest-btn" style={{ justifyContent: 'center', borderRadius: '12px', height: '44px' }}>
              <Plus size={16} /> Schedule
            </button>
          </form>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="button" className={`category-pill ${scheduleRange === 'daily' ? 'active' : ''}`} onClick={() => setScheduleRange('daily')}>Today</button>
            <button type="button" className={`category-pill ${scheduleRange === 'week' ? 'active' : ''}`} onClick={() => setScheduleRange('week')}>Next 7 Days</button>
          </div>

          <div className="glass-panel" style={{ padding: '1.25rem', borderRadius: '20px' }}>
            {visibleSessions.length === 0 ? (
              <p style={{ color: 'var(--text-3)', fontSize: '0.86rem', padding: '1rem 0' }}>
                No study sessions scheduled for {scheduleRange === 'daily' ? 'today' : 'the next 7 days'}.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {visibleSessions.map((sess) => (
                  <div key={sess.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', padding: '0.85rem 1rem', borderRadius: '14px', background: sess.completed ? 'rgba(16,185,129,0.08)' : 'rgba(255,255,255,0.03)', border: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <input type="checkbox" checked={Boolean(sess.completed)} onChange={() => handleToggleSession(sess)} style={{ width: '18px', height: '18px', accentColor: '#10b981', cursor: 'pointer' }} />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.9rem', textDecoration: sess.completed ? 'line-through' : 'none' }}>{sess.title}</div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-3)' }}>
                          {sess.session_date} · {sess.start_time} · {sess.duration_minutes} mins · {sess.subject}
                        </div>
                      </div>
                    </div>
                    <button type="button" onClick={() => handleDeleteSession(sess.id)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── EXAMS TAB ── */}
      {activeTab === 'exams' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <form onSubmit={handleAddExam} className="glass-panel" style={{ padding: '1.15rem', borderRadius: '18px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.7rem', alignItems: 'end' }}>
            <div>
              <label className="form-label">Exam Title *</label>
              <input className="form-input" value={examTitle} onChange={(e) => setExamTitle(e.target.value)} placeholder="e.g. DBMS Mid-Sem" required />
            </div>
            <div>
              <label className="form-label">Subject</label>
              <input className="form-input" value={examSubject} onChange={(e) => setExamSubject(e.target.value)} placeholder="e.g. DBMS" />
            </div>
            <div>
              <label className="form-label">Exam Date *</label>
              <input type="date" className="form-input" value={examDate} onChange={(e) => setExamDate(e.target.value)} required />
            </div>
            <div>
              <label className="form-label">Time</label>
              <input type="time" className="form-input" value={examTime} onChange={(e) => setExamTime(e.target.value)} />
            </div>
            <div>
              <label className="form-label">Room / Hall</label>
              <input className="form-input" value={examLocation} onChange={(e) => setExamLocation(e.target.value)} placeholder="Block B-204" />
            </div>
            <button type="submit" className="pinterest-btn" style={{ justifyContent: 'center', borderRadius: '12px', height: '44px' }}>
              <Plus size={16} /> Add Exam
            </button>
          </form>

          {exams.length === 0 ? (
            <div className="glass-panel empty-state" style={{ borderRadius: '20px' }}>
              <div className="empty-state-icon"><GraduationCap size={28} /></div>
              <h4 style={{ fontWeight: 800 }}>No exams scheduled</h4>
              <p style={{ color: 'var(--text-2)', fontSize: '0.85rem' }}>Add upcoming mid-sems, finals, or quizzes to track readiness.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
              {exams.map((exam) => (
                <div key={exam.id} className="glass-panel" style={{ padding: '1.25rem', borderRadius: '20px', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <h4 style={{ fontSize: '1rem', fontWeight: 800 }}>{exam.title}</h4>
                      <p style={{ fontSize: '0.78rem', color: 'var(--text-2)', marginTop: '0.15rem' }}>
                        {exam.exam_date} {exam.exam_time ? `at ${exam.exam_time}` : ''} {exam.location ? `· ${exam.location}` : ''}
                      </p>
                    </div>
                    <button type="button" onClick={() => handleDeleteExam(exam.id)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', fontWeight: 700, marginBottom: '0.3rem' }}>
                      <span style={{ color: 'var(--text-2)' }}>Readiness</span>
                      <span>{exam.readiness || 0}%</span>
                    </div>
                    <input type="range" min={0} max={100} value={exam.readiness || 0} onChange={(e) => handleExamReadiness(exam, Number(e.target.value))} style={{ width: '100%', accentColor: '#8055F6' }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── AI PLAN TAB ── */}
      {activeTab === 'ai-plan' && (
        <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '22px', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Sparkles size={18} color="var(--red)" /> AI Study Plan Generator
          </h3>
          <form onSubmit={handleGenerateAiPlan} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.85rem', alignItems: 'end' }}>
            <div>
              <label className="form-label">Days Until Exam</label>
              <input type="number" min={1} max={180} className="form-input" value={daysLeft} onChange={(e) => setDaysLeft(Number(e.target.value))} />
            </div>
            <div>
              <label className="form-label">Daily Study Hours</label>
              <input type="number" min={1} max={16} className="form-input" value={dailyHours} onChange={(e) => setDailyHours(Number(e.target.value))} />
            </div>
            <div style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Subjects & Key Topics</label>
              <input className="form-input" value={subjectsInput} onChange={(e) => setSubjectsInput(e.target.value)} placeholder="e.g. DSA (Trees, Graphs), Operating Systems, DBMS" />
            </div>
            <button type="submit" className="pinterest-btn" disabled={isGenerating} style={{ borderRadius: '12px', justifyContent: 'center', height: '44px' }}>
              <Sparkles size={16} /> {isGenerating ? 'Generating…' : 'Generate Plan'}
            </button>
          </form>

          {aiPlan && (
            <div style={{ background: 'rgba(0,0,0,0.22)', border: '1px solid var(--border)', borderRadius: '16px', padding: '1.25rem', whiteSpace: 'pre-line', fontSize: '0.88rem', color: 'var(--text-2)', lineHeight: 1.7 }}>
              {aiPlan}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import { useResearch } from '../../context/ResearchContext';
import { useAuth } from '../../context/AuthContext';
import {
  fetchDashboardSummaryAPI,
  fetchStudyVerseAPI,
  acceptFriendRequestAPI,
  rejectFriendRequestAPI
} from '../../services/api';
import { TiltCard3D } from '../ThreeD/TiltCard3D';
import { AiOrb3D } from '../ThreeD/AiOrb3D';
import { UserAvatar } from '../Common/UserAvatar';
import {
  Calendar, CheckCircle2, Clock, BookOpen, Edit3, Users, Share2,
  Sparkles, Zap, ArrowRight, GraduationCap, Check, X, Inbox,
  Trophy, Flame, FileSearch, Radio, Compass, Library
} from 'lucide-react';

// Lazy load heavy WebGL 3D hero scene so dashboard paints instantly
const HeroScene3D = lazy(() => import('../ThreeD/HeroScene3D'));

export const DashboardOverview = () => {
  const { user } = useAuth();
  const { showToast, refreshNotifications } = useResearch();
  const navigate = useNavigate();

  const [summary, setSummary] = useState(null);
  const [verse, setVerse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyReqId, setBusyReqId] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes, svRes] = await Promise.all([
        fetchDashboardSummaryAPI(),
        fetchStudyVerseAPI().catch(() => null)
      ]);
      setSummary(sumRes?.data || null);
      setVerse(svRes?.data || null);
    } catch {
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRequestAction = async (reqId, accept, name) => {
    setBusyReqId(reqId);
    try {
      if (accept) {
        await acceptFriendRequestAPI(reqId);
        showToast(`Connected with ${name || 'student'}!`, 'success');
      } else {
        await rejectFriendRequestAPI(reqId);
        showToast('Request rejected.', 'info');
      }
      await loadAll();
      refreshNotifications();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyReqId(null);
    }
  };

  const daysUntil = (dateStr) => {
    if (!dateStr) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = Math.round((new Date(dateStr + 'T00:00:00') - today) / 86400000);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    if (diff < 0) return 'Passed';
    return `${diff}d left`;
  };

  const stats = summary?.stats || {
    totalTasks: 0, completedTasks: 0, pendingTasks: 0, studyProgress: 0,
    upcomingExamsCount: 0, coursesCount: 0, pendingRequestsCount: 0,
    friendsCount: 0, sharedWithMeCount: 0
  };
  const gStats = verse?.stats || { xp: 0, level: 1, current_streak: 0, weekly_xp: 0, weekly_goal_xp: 300 };

  const quickActions = [
    { label: 'StudyVerse', desc: 'XP, streaks & 3D badges', icon: Trophy, color: '#8055F6', path: '/studyverse' },
    { label: 'AI Doc Assistant', desc: 'PDF Q&A & MCQs', icon: FileSearch, color: '#25C8F5', path: '/ai-docs' },
    { label: 'Study Rooms', desc: 'Live Pomodoro groups', icon: Radio, color: '#579BFF', path: '/study-rooms' },
    { label: 'Skill Roadmap', desc: 'Career skill tracking', icon: Compass, color: '#19C995', path: '/roadmap' },
    { label: 'Smart Exam Prep', desc: 'Quizzes & weak topics', icon: GraduationCap, color: '#F5B94C', path: '/exam-prep' },
    { label: 'Campus Hub', desc: 'Rate & discover files', icon: Library, color: '#A78BFA', path: '/campus-hub' }
  ];

  // Build simple weekly XP bar chart from real xp_events
  const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const xpByDay = [0, 0, 0, 0, 0, 0, 0];
  (verse?.activity || []).forEach((ev) => {
    const d = new Date(ev.created_at);
    const dayIdx = (d.getDay() + 6) % 7; // Mon=0..Sun=6
    xpByDay[dayIdx] += ev.xp_amount || 0;
  });
  const maxDayXp = Math.max(50, ...xpByDay);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Interactive 3D Hero Section */}
      <div
        className="glass-panel"
        style={{
          padding: '1.5rem 1.75rem',
          borderRadius: '26px',
          background: 'linear-gradient(135deg, rgba(128,85,246,0.16) 0%, rgba(15,22,40,0.85) 55%, rgba(37,200,245,0.12) 100%)',
          border: '1px solid var(--border-bright)'
        }}
      >
        <div className="hero-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
              <span className="status-badge" style={{ background: 'var(--violet-soft)', color: 'var(--violet-light)' }}>
                <Zap size={12} /> Level {gStats.level} · {gStats.xp} XP
              </span>
              <span className="status-badge" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
                <Flame size={12} /> {gStats.current_streak}d Streak
              </span>
            </div>
            <h2 style={{ fontSize: '1.75rem', fontWeight: 900, lineHeight: 1.15 }}>
              Welcome back, <span className="gradient-text">{user?.name || 'Scholar'}</span>
            </h2>
            <p style={{ color: 'var(--text-2)', fontSize: '0.88rem', lineHeight: 1.6, maxWidth: '520px' }}>
              {stats.pendingTasks > 0
                ? `${stats.pendingTasks} pending task${stats.pendingTasks === 1 ? '' : 's'}, ${stats.upcomingExamsCount} upcoming exam${stats.upcomingExamsCount === 1 ? '' : 's'}, and ${stats.sharedWithMeCount} resource${stats.sharedWithMeCount === 1 ? '' : 's'} shared with you.`
                : 'Explore your AI Document Assistant, join a Virtual Study Room, or track your personalized Skill Roadmap.'}
            </p>
            <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', marginTop: '0.2rem' }}>
              <button type="button" className="btn-primary" onClick={() => navigate('/ai-docs')}>
                <Sparkles size={16} /> AI Doc Assistant
              </button>
              <button type="button" className="btn-cyan" onClick={() => navigate('/studyverse')}>
                <Trophy size={15} /> Open StudyVerse
              </button>
              <button type="button" className="btn-secondary" onClick={() => navigate('/shared-files')}>
                <Share2 size={15} /> Share File
              </button>
            </div>
          </div>

          <Suspense
            fallback={
              <div style={{ height: '220px', borderRadius: '20px', background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <AiOrb3D size={56} />
              </div>
            }
          >
            <HeroScene3D height={220} />
          </Suspense>
        </div>
      </div>

      {/* Key Metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.95rem' }}>
        {[
          { label: 'Study Progress', value: `${stats.studyProgress}%`, sub: `${stats.completedTasks}/${stats.totalTasks} tasks done`, icon: CheckCircle2, color: '#19C995', path: '/study-planner', pct: stats.studyProgress },
          { label: 'StudyVerse XP', value: `${gStats.xp}`, sub: `Level ${gStats.level} · ${gStats.current_streak}d streak`, icon: Trophy, color: '#8055F6', path: '/studyverse', pct: Math.min(100, Math.round(((gStats.xp % 200) / 200) * 100)) },
          { label: 'Upcoming Exams', value: stats.upcomingExamsCount, sub: `${stats.coursesCount} courses active`, icon: GraduationCap, color: '#F5B94C', path: '/study-planner?tab=exams' },
          { label: 'Friends & Shares', value: stats.friendsCount, sub: `${stats.sharedWithMeCount} files shared`, icon: Users, color: '#25C8F5', path: '/friends' }
        ].map(({ label, value, sub, icon: Icon, color, path, pct }) => (
          <TiltCard3D
            key={label}
            className="glass-panel"
            onClick={() => navigate(path)}
            style={{ padding: '1.15rem', borderRadius: '20px', display: 'flex', flexDirection: 'column', gap: '0.65rem', cursor: 'pointer' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
              <div style={{ width: '44px', height: '44px', borderRadius: '14px', background: `${color}22`, border: `1px solid ${color}45`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Icon size={21} color={color} />
              </div>
              <div>
                <div style={{ fontSize: '1.45rem', fontWeight: 900, fontFamily: "'Outfit', sans-serif", lineHeight: 1 }}>{value}</div>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-2)', marginTop: '0.16rem' }}>{label}</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-3)' }}>{sub}</div>
              </div>
            </div>
            {pct !== undefined && (
              <div style={{ width: '100%', height: '5px', borderRadius: '99px', background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                <div style={{ width: `${pct}%`, height: '100%', borderRadius: '99px', background: color, transition: 'width 0.5s ease' }} />
              </div>
            )}
          </TiltCard3D>
        ))}
      </div>

      {/* Innovation Quick Access */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: '0.8rem' }}>
        {quickActions.map(({ label, desc, icon: Icon, color, path }) => (
          <TiltCard3D
            key={label}
            className="glass-panel"
            onClick={() => navigate(path)}
            style={{ padding: '1rem', borderRadius: '18px', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}
          >
            <div style={{ width: '36px', height: '36px', borderRadius: '11px', background: `${color}20`, border: `1px solid ${color}38`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon size={18} color={color} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{label}</div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-3)' }}>{desc}</div>
            </div>
          </TiltCard3D>
        ))}
      </div>

      {/* Main Content Grid */}
      <div className="dashboard-main-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Weekly Learning Analytics Chart (Real XP Events) */}
          <div className="glass-panel" style={{ padding: '1.35rem', borderRadius: '22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div>
                <h3 style={{ fontSize: '1.04rem', fontWeight: 800 }}>Weekly Learning Analytics</h3>
                <p style={{ fontSize: '0.74rem', color: 'var(--text-3)' }}>Real XP earned across the week</p>
              </div>
              <span className="status-badge" style={{ background: 'var(--cyan-soft)', color: 'var(--cyan)' }}>
                {gStats.weekly_xp} / {gStats.weekly_goal_xp} XP
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '0.6rem', alignItems: 'end', height: '120px', paddingTop: '0.5rem' }}>
              {weekDays.map((day, idx) => {
                const hPct = Math.max(8, Math.round((xpByDay[idx] / maxDayXp) * 100));
                return (
                  <div key={day} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem', height: '100%', justifyContent: 'flex-end' }}>
                    <span style={{ fontSize: '0.66rem', color: 'var(--text-3)', fontWeight: 700 }}>{xpByDay[idx] || ''}</span>
                    <div
                      style={{
                        width: '100%',
                        maxWidth: '34px',
                        height: `${hPct}%`,
                        borderRadius: '8px 8px 4px 4px',
                        background: xpByDay[idx] > 0 ? 'var(--grad-primary)' : 'var(--bg-elevated)',
                        transition: 'height 0.4s ease'
                      }}
                    />
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-2)', fontWeight: 600 }}>{day}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Today's Tasks */}
          <div className="glass-panel" style={{ padding: '1.35rem', borderRadius: '22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
              <h3 style={{ fontSize: '1.04rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Clock size={17} color="var(--cyan)" /> Upcoming Tasks & Deadlines
              </h3>
              <button type="button" className="btn-secondary" style={{ fontSize: '0.75rem', padding: '0.35rem 0.75rem' }} onClick={() => navigate('/study-planner')}>
                Planner <ArrowRight size={13} />
              </button>
            </div>
            {loading ? (
              <div className="empty-state" style={{ padding: '1.5rem' }}><div className="spinner" /></div>
            ) : (!summary || summary.upcomingTasks.length === 0) ? (
              <p style={{ color: 'var(--text-3)', fontSize: '0.84rem' }}>All caught up! Add study tasks in Study Planner.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {summary.upcomingTasks.map((task) => (
                  <div key={task.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 0.9rem', borderRadius: '14px', background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{task.title}</div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-3)' }}>{task.subject} {task.due_date ? `· Due ${task.due_date}` : ''}</div>
                    </div>
                    <span className="status-badge" style={{ background: task.priority === 'high' ? 'var(--error-soft)' : 'var(--violet-soft)', color: task.priority === 'high' ? 'var(--error)' : 'var(--violet-light)' }}>
                      {task.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Notes & Courses */}
          <div className="two-col-grid">
            <div className="glass-panel" style={{ padding: '1.2rem', borderRadius: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.7rem' }}>
                <h4 style={{ fontSize: '0.94rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Edit3 size={14} color="var(--warning)" /> Recent Notes</h4>
                <button type="button" onClick={() => navigate('/notes')} style={{ background: 'none', border: 'none', color: 'var(--cyan)', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer' }}>All</button>
              </div>
              {(!summary?.recentNotes || summary.recentNotes.length === 0) ? (
                <p style={{ color: 'var(--text-3)', fontSize: '0.8rem' }}>No notes yet.</p>
              ) : summary.recentNotes.slice(0, 3).map((n) => (
                <div key={n.id} onClick={() => navigate('/notes')} style={{ padding: '0.5rem 0.65rem', borderRadius: '10px', background: 'var(--bg-elevated)', marginBottom: '0.4rem', cursor: 'pointer' }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.title}</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-3)' }}>{n.subject || n.category}</div>
                </div>
              ))}
            </div>
            <div className="glass-panel" style={{ padding: '1.2rem', borderRadius: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.7rem' }}>
                <h4 style={{ fontSize: '0.94rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.35rem' }}><BookOpen size={14} color="var(--success)" /> Recent Courses</h4>
                <button type="button" onClick={() => navigate('/courses')} style={{ background: 'none', border: 'none', color: 'var(--cyan)', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer' }}>All</button>
              </div>
              {(!summary?.recentCourses || summary.recentCourses.length === 0) ? (
                <p style={{ color: 'var(--text-3)', fontSize: '0.8rem' }}>No courses yet.</p>
              ) : summary.recentCourses.slice(0, 3).map((c) => (
                <div key={c.id} onClick={() => navigate('/courses')} style={{ padding: '0.5rem 0.65rem', borderRadius: '10px', background: 'var(--bg-elevated)', marginBottom: '0.4rem', cursor: 'pointer' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', fontWeight: 700 }}>
                    <span>{c.title}</span><span style={{ color: 'var(--success)' }}>{c.progress || 0}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Upcoming Exams */}
          <div className="glass-panel" style={{ padding: '1.25rem', borderRadius: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
              <h3 style={{ fontSize: '0.96rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.4rem' }}><GraduationCap size={16} color="var(--warning)" /> Upcoming Exams</h3>
              <button type="button" onClick={() => navigate('/study-planner?tab=exams')} style={{ background: 'none', border: 'none', color: 'var(--cyan)', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer' }}>Manage</button>
            </div>
            {(!summary?.upcomingExams || summary.upcomingExams.length === 0) ? (
              <p style={{ color: 'var(--text-3)', fontSize: '0.8rem' }}>No upcoming exams scheduled.</p>
            ) : summary.upcomingExams.map((ex) => (
              <div key={ex.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.65rem 0.8rem', borderRadius: '12px', background: 'var(--warning-soft)', border: '1px solid rgba(245,185,76,0.28)', marginBottom: '0.5rem' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{ex.title}</div>
                  <div style={{ fontSize: '0.71rem', color: 'var(--text-2)' }}>{ex.exam_date}</div>
                </div>
                <span className="status-badge" style={{ background: 'rgba(245,185,76,0.2)', color: 'var(--warning)' }}>{daysUntil(ex.exam_date)}</span>
              </div>
            ))}
          </div>

          {/* Pending Requests */}
          <div className="glass-panel" style={{ padding: '1.25rem', borderRadius: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
              <h3 style={{ fontSize: '0.96rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Inbox size={15} color="var(--violet-light)" /> Friend Requests</h3>
              <button type="button" onClick={() => navigate('/friends?tab=requests')} style={{ background: 'none', border: 'none', color: 'var(--cyan)', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer' }}>View all</button>
            </div>
            {(!summary?.pendingRequests || summary.pendingRequests.length === 0) ? (
              <p style={{ color: 'var(--text-3)', fontSize: '0.8rem' }}>No pending requests.</p>
            ) : summary.pendingRequests.map((req) => (
              <div key={req.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', padding: '0.55rem', borderRadius: '12px', background: 'var(--bg-elevated)', marginBottom: '0.45rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
                  <UserAvatar src={req.sender?.avatar} name={req.sender?.name || 'S'} size={30} />
                  <span style={{ fontWeight: 700, fontSize: '0.82rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{req.sender?.name}</span>
                </div>
                <div style={{ display: 'flex', gap: '0.3rem' }}>
                  <button type="button" className="btn-success" style={{ padding: '0.28rem 0.45rem' }} disabled={busyReqId === req.id} onClick={() => handleRequestAction(req.id, true, req.sender?.name)}><Check size={12} /></button>
                  <button type="button" className="btn-danger" style={{ padding: '0.28rem 0.45rem' }} disabled={busyReqId === req.id} onClick={() => handleRequestAction(req.id, false)}><X size={12} /></button>
                </div>
              </div>
            ))}
          </div>

          {/* Recent Connections */}
          <div className="glass-panel" style={{ padding: '1.25rem', borderRadius: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
              <h3 style={{ fontSize: '0.96rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Users size={15} color="var(--success)" /> Recent Connections</h3>
              <button type="button" onClick={() => navigate('/friends?tab=friends')} style={{ background: 'none', border: 'none', color: 'var(--cyan)', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer' }}>My Friends</button>
            </div>
            {(!summary?.recentConnections || summary.recentConnections.length === 0) ? (
              <button type="button" className="btn-secondary" style={{ fontSize: '0.78rem' }} onClick={() => navigate('/friends')}>Discover Students</button>
            ) : summary.recentConnections.slice(0, 4).map((f) => (
              <div key={f.id} onClick={() => navigate(`/students/${f.id}`)} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.5rem 0.6rem', borderRadius: '10px', background: 'var(--bg-elevated)', marginBottom: '0.4rem', cursor: 'pointer' }}>
                <UserAvatar src={f.avatar} name={f.name || 'F'} size={30} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>{f.name}</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-3)' }}>{f.course || 'Connected'}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

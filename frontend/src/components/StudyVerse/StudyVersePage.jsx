import React, { useState, useEffect, useCallback } from 'react';
import { useResearch } from '../../context/ResearchContext';
import { fetchStudyVerseAPI, setWeeklyGoalAPI } from '../../services/api';
import { Badge3D } from '../ThreeD/Badge3D';
import { TiltCard3D } from '../ThreeD/TiltCard3D';
import { UserAvatar } from '../Common/UserAvatar';
import { Trophy, Flame, Zap, Target, Users, History, Award, ShieldCheck } from 'lucide-react';

export const StudyVersePage = () => {
  const { showToast } = useResearch();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [goalInput, setGoalInput] = useState(300);
  const [savingGoal, setSavingGoal] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetchStudyVerseAPI();
      setData(res.data);
      setGoalInput(res.data?.stats?.weekly_goal_xp || 300);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveGoal = async (e) => {
    e.preventDefault();
    setSavingGoal(true);
    try {
      await setWeeklyGoalAPI(Number(goalInput));
      showToast('Weekly learning goal updated!', 'success');
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingGoal(false);
    }
  };

  if (loading) {
    return <div className="empty-state"><div className="spinner" /><p style={{ color: 'var(--text-2)', fontSize: '0.88rem' }}>Loading StudyVerse…</p></div>;
  }

  if (errorMsg || !data) {
    return (
      <div className="glass-panel empty-state" style={{ borderRadius: '22px' }}>
        <Award size={34} color="var(--warning)" />
        <h3 style={{ fontWeight: 800 }}>StudyVerse Setup Required</h3>
        <p style={{ color: 'var(--text-2)', fontSize: '0.86rem', maxWidth: '460px' }}>
          {errorMsg || 'Run backend/models/migrations/002_studyhub_innovation_migration.sql in Supabase SQL Editor to enable server-verified XP, streaks, badges, and leaderboards.'}
        </p>
      </div>
    );
  }

  const { stats, achievements, activity, leaderboard } = data;
  const levelPct = Math.min(100, Math.round((stats.xp_in_level / stats.next_level_xp) * 100));
  const weeklyPct = Math.min(100, Math.round((stats.weekly_xp / Math.max(1, stats.weekly_goal_xp)) * 100));
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Hero Banner */}
      <div
        className="glass-panel"
        style={{
          padding: '1.65rem 1.85rem',
          borderRadius: '24px',
          background: 'linear-gradient(135deg, rgba(128,85,246,0.2) 0%, rgba(37,200,245,0.12) 100%)',
          border: '1px solid rgba(128,85,246,0.34)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem'
        }}
      >
        <div>
          <span className="status-badge" style={{ background: 'rgba(25,201,149,0.16)', color: 'var(--success)', marginBottom: '0.45rem' }}>
            <ShieldCheck size={12} /> Server-Verified Anti-Cheat XP
          </span>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 900 }}>
            Study<span className="gradient-text">Verse</span> Gamification
          </h2>
          <p style={{ color: 'var(--text-2)', fontSize: '0.86rem', marginTop: '0.25rem' }}>
            Earn XP automatically by completing real tasks, notes, sessions, quizzes, roadmap topics, and study rooms.
          </p>
        </div>

        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '2.2rem', fontWeight: 900, fontFamily: "'Outfit', sans-serif", lineHeight: 1 }} className="gradient-text">
            LVL {stats.level}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-2)', fontWeight: 700, marginTop: '0.2rem' }}>
            {stats.xp} Total XP
          </div>
        </div>
      </div>

      {/* Stat Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.95rem' }}>
        <TiltCard3D className="glass-panel" style={{ padding: '1.2rem', borderRadius: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '13px', background: 'var(--grad-ai)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Zap size={20} color="#fff" />
            </div>
            <div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800 }}>{stats.xp_in_level} / {stats.next_level_xp}</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-2)' }}>XP to Level {stats.level + 1}</div>
            </div>
          </div>
          <div style={{ width: '100%', height: '7px', borderRadius: '99px', background: 'var(--bg-elevated)', overflow: 'hidden' }}>
            <div style={{ width: `${levelPct}%`, height: '100%', background: 'var(--grad-primary)' }} />
          </div>
        </TiltCard3D>

        <TiltCard3D className="glass-panel" style={{ padding: '1.2rem', borderRadius: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '13px', background: 'linear-gradient(135deg, #F5B94C, #FF647C)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Flame size={20} color="#fff" />
            </div>
            <div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800 }}>{stats.current_streak} Days</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-2)' }}>Best Streak: {stats.longest_streak}d</div>
            </div>
          </div>
        </TiltCard3D>

        <TiltCard3D className="glass-panel" style={{ padding: '1.2rem', borderRadius: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '13px', background: 'linear-gradient(135deg, #19C995, #25C8F5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Target size={20} color="#fff" />
            </div>
            <div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800 }}>{stats.weekly_xp} / {stats.weekly_goal_xp}</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-2)' }}>Weekly XP Goal ({weeklyPct}%)</div>
            </div>
          </div>
          <div style={{ width: '100%', height: '7px', borderRadius: '99px', background: 'var(--bg-elevated)', overflow: 'hidden' }}>
            <div style={{ width: `${weeklyPct}%`, height: '100%', background: 'var(--grad-success)' }} />
          </div>
        </TiltCard3D>

        <TiltCard3D className="glass-panel" style={{ padding: '1.2rem', borderRadius: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '13px', background: 'linear-gradient(135deg, #579BFF, #8055F6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Trophy size={20} color="#fff" />
            </div>
            <div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800 }}>{unlockedCount} / {achievements.length}</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-2)' }}>3D Badges Unlocked</div>
            </div>
          </div>
        </TiltCard3D>
      </div>

      {/* Weekly Goal Config */}
      <form onSubmit={handleSaveGoal} className="glass-panel" style={{ padding: '1rem 1.25rem', borderRadius: '18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ fontSize: '0.88rem', fontWeight: 700 }}>Adjust Weekly XP Target</div>
        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
          <input type="number" min={50} max={10000} step={50} className="form-input" style={{ width: '120px', padding: '0.45rem 0.7rem' }} value={goalInput} onChange={(e) => setGoalInput(e.target.value)} />
          <button type="submit" className="btn-primary" style={{ padding: '0.48rem 1rem', fontSize: '0.82rem' }} disabled={savingGoal}>
            {savingGoal ? 'Saving…' : 'Update Goal'}
          </button>
        </div>
      </form>

      {/* 3D Achievement Badges */}
      <div>
        <h3 style={{ fontSize: '1.08rem', fontWeight: 800, marginBottom: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <Award size={18} color="var(--cyan)" /> Interactive 3D Achievement Badges
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '0.95rem' }}>
          {achievements.map((b) => <Badge3D key={b.id} badge={b} />)}
        </div>
      </div>

      {/* Leaderboard & Activity */}
      <div className="two-col-grid">
        <div className="glass-panel" style={{ padding: '1.35rem', borderRadius: '20px' }}>
          <h3 style={{ fontSize: '1.02rem', fontWeight: 800, marginBottom: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Users size={17} color="var(--violet-light)" /> Friends Leaderboard
          </h3>
          {leaderboard.length === 0 ? (
            <p style={{ color: 'var(--text-3)', fontSize: '0.84rem' }}>Connect with friends to compete together!</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {leaderboard.map((row, idx) => (
                <div
                  key={row.user_id}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '0.65rem 0.85rem', borderRadius: '14px',
                    background: row.is_me ? 'var(--violet-soft)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${row.is_me ? 'rgba(128,85,246,0.4)' : 'var(--border)'}`
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                    <span style={{ fontWeight: 900, width: '22px', color: idx === 0 ? 'var(--warning)' : 'var(--text-3)' }}>#{idx + 1}</span>
                    <UserAvatar src={row.avatar} name={row.name || 'S'} size={32} />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>{row.name} {row.is_me ? '(You)' : ''}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-3)' }}>LVL {row.level} · {row.current_streak}d streak</div>
                    </div>
                  </div>
                  <div style={{ fontWeight: 800, color: 'var(--cyan)', fontSize: '0.86rem' }}>{row.xp} XP</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-panel" style={{ padding: '1.35rem', borderRadius: '20px' }}>
          <h3 style={{ fontSize: '1.02rem', fontWeight: 800, marginBottom: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <History size={17} color="var(--cyan)" /> Recent XP Activity
          </h3>
          {activity.length === 0 ? (
            <p style={{ color: 'var(--text-3)', fontSize: '0.84rem' }}>Complete a task, note, or quiz to earn your first XP!</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '300px', overflowY: 'auto' }}>
              {activity.map((ev) => (
                <div key={ev.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', padding: '0.6rem 0.75rem', borderRadius: '12px', background: 'rgba(255,255,255,0.03)' }}>
                  <div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>{ev.description}</div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-3)' }}>{new Date(ev.created_at).toLocaleString()}</div>
                  </div>
                  <span className="status-badge" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>+{ev.xp_amount} XP</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

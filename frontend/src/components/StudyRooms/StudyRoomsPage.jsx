import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useResearch } from '../../context/ResearchContext';
import {
  fetchRoomsAPI, createRoomAPI, updateRoomAPI, deleteRoomAPI,
  inviteToRoomAPI, joinRoomAPI, leaveRoomAPI, addRoomResourceAPI,
  fetchFriendsAPI, fetchMyAcademicFilesAPI
} from '../../services/api';
import {
  Radio, Plus, Play, Pause, RotateCcw, Users, Lock, Trash2,
  UserPlus, FolderPlus, LogOut, X
} from 'lucide-react';

function fmtTime(sec = 0) {
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = (sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export const StudyRoomsPage = () => {
  const { user } = useAuth();
  const { showToast } = useResearch();

  const [rooms, setRooms] = useState([]);
  const [friends, setFriends] = useState([]);
  const [myFiles, setMyFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [goal, setGoal] = useState('');
  const [minutes, setMinutes] = useState(25);
  const [isPrivate, setIsPrivate] = useState(true);
  const [selectedFriends, setSelectedFriends] = useState([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [rRes, fRes, fileRes] = await Promise.all([
        fetchRoomsAPI(),
        fetchFriendsAPI().catch(() => ({ data: [] })),
        fetchMyAcademicFilesAPI().catch(() => ({ data: [] }))
      ]);
      setRooms(rRes.data || []);
      setFriends(fRes.data || []);
      setMyFiles(fileRes.data || []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
    const sync = setInterval(() => {
      fetchRoomsAPI().then((r) => setRooms(r.data || [])).catch(() => {});
    }, 10000);
    return () => clearInterval(sync);
  }, [loadAll]);

  // Smooth local countdown ticking for running timers
  useEffect(() => {
    const t = setInterval(() => {
      setRooms((prev) =>
        prev.map((r) =>
          r.timer_running && r.timer_remaining_seconds > 0
            ? { ...r, timer_remaining_seconds: r.timer_remaining_seconds - 1 }
            : r
        )
      );
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await createRoomAPI({
        title, subject, shared_goal: goal,
        timer_minutes: Number(minutes),
        is_private: isPrivate,
        invited_friend_ids: selectedFriends
      });
      showToast('Virtual Study Room created!', 'success');
      setShowCreate(false);
      setTitle(''); setSubject(''); setGoal(''); setSelectedFriends([]);
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleTimer = async (room) => {
    const nextRun = !room.timer_running;
    try {
      await updateRoomAPI(room.id, {
        timer_running: nextRun,
        timer_remaining_seconds: room.timer_remaining_seconds
      });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleResetTimer = async (room) => {
    try {
      await updateRoomAPI(room.id, {
        timer_running: false,
        timer_remaining_seconds: room.timer_duration_seconds || 1500
      });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleProgress = async (room, val) => {
    setRooms((prev) => prev.map((r) => (r.id === room.id ? { ...r, goal_progress: val } : r)));
    try {
      await updateRoomAPI(room.id, { goal_progress: val });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleInvite = async (roomId, friendId) => {
    if (!friendId) return;
    try {
      await inviteToRoomAPI(roomId, friendId);
      showToast('Friend invited to study room!', 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleShareResource = async (roomId, fileId) => {
    if (!fileId) return;
    try {
      await addRoomResourceAPI(roomId, fileId);
      showToast('Resource linked to study room!', 'success');
      loadAll();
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
          background: 'linear-gradient(135deg, rgba(37,200,245,0.14) 0%, rgba(128,85,246,0.14) 100%)',
          border: '1px solid var(--border-cyan)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem'
        }}
      >
        <div>
          <span className="status-badge" style={{ background: 'var(--cyan-soft)', color: 'var(--cyan)', marginBottom: '0.4rem' }}>
            <Radio size={12} /> Synced Pomodoro Sessions
          </span>
          <h2 style={{ fontSize: '1.45rem', fontWeight: 800 }}>Virtual Study Rooms</h2>
          <p style={{ color: 'var(--text-2)', fontSize: '0.86rem', marginTop: '0.2rem' }}>
            Study privately with accepted friends, track a shared goal, synchronize Pomodoro timers, and share permitted resources.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={() => setShowCreate(true)}>
          <Plus size={17} /> Create Room
        </button>
      </div>

      {errorMsg && (
        <div style={{ padding: '0.85rem 1.1rem', borderRadius: '14px', background: 'var(--error-soft)', border: '1px solid rgba(255,100,124,0.35)', color: 'var(--error)', fontSize: '0.85rem', fontWeight: 600 }}>
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="empty-state"><div className="spinner" /></div>
      ) : rooms.length === 0 ? (
        <div className="glass-panel empty-state" style={{ borderRadius: '22px' }}>
          <div className="empty-state-icon"><Radio size={30} /></div>
          <h4 style={{ fontWeight: 800 }}>No study rooms yet</h4>
          <p style={{ color: 'var(--text-2)', fontSize: '0.85rem', maxWidth: '340px' }}>
            Create a private focus room and invite friends to study together with a shared timer.
          </p>
          <button type="button" className="btn-primary" onClick={() => setShowCreate(true)}>
            <Plus size={16} /> Create First Room
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1.1rem' }}>
          {rooms.map((room) => {
            const isHost = room.host_id === user?.id;
            const myMember = (room.study_room_members || []).find((m) => m.user_id === user?.id);
            const activeMembers = (room.study_room_members || []).filter((m) => m.status === 'active');

            return (
              <div key={room.id} className="glass-panel card-3d-hover" style={{ padding: '1.35rem', borderRadius: '22px', display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                  <div>
                    <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', marginBottom: '0.35rem' }}>
                      <span className="status-badge" style={{ background: room.is_private ? 'var(--violet-soft)' : 'var(--success-soft)', color: room.is_private ? 'var(--violet-light)' : 'var(--success)' }}>
                        {room.is_private ? <Lock size={11} /> : <Users size={11} />}
                        {room.is_private ? 'Private' : 'Friends'}
                      </span>
                      <span style={{ fontSize: '0.73rem', color: 'var(--text-3)' }}>{room.subject}</span>
                    </div>
                    <h3 style={{ fontSize: '1.08rem', fontWeight: 800 }}>{room.title}</h3>
                    {room.shared_goal && <p style={{ fontSize: '0.8rem', color: 'var(--text-2)', marginTop: '0.2rem' }}>Goal: {room.shared_goal}</p>}
                  </div>
                  {isHost && (
                    <button type="button" onClick={() => deleteRoomAPI(room.id).then(() => { showToast('Room deleted.', 'info'); loadAll(); }).catch((err) => showToast(err.message, 'error'))} style={{ background: 'none', border: 'none', color: 'var(--error)', cursor: 'pointer' }} title="Delete Room">
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>

                {/* Shared Pomodoro Timer */}
                <div style={{ padding: '1rem', borderRadius: '16px', background: 'var(--bg-elevated)', border: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: room.timer_running ? 'var(--success)' : 'var(--text-3)', fontWeight: 800 }}>
                      {room.timer_running ? 'Focus Timer Running' : 'Pomodoro Paused'}
                    </div>
                    <div style={{ fontSize: '1.9rem', fontWeight: 900, fontFamily: "'Outfit', sans-serif", color: 'var(--cyan)', lineHeight: 1.1 }}>
                      {fmtTime(room.timer_remaining_seconds)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button type="button" className="btn-primary" style={{ padding: '0.5rem 0.7rem' }} onClick={() => handleToggleTimer(room)}>
                      {room.timer_running ? <Pause size={16} /> : <Play size={16} />}
                    </button>
                    <button type="button" className="btn-secondary" style={{ padding: '0.5rem 0.65rem' }} onClick={() => handleResetTimer(room)}>
                      <RotateCcw size={15} />
                    </button>
                  </div>
                </div>

                {/* Shared Goal Progress */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', fontWeight: 700, marginBottom: '0.25rem' }}>
                    <span style={{ color: 'var(--text-2)' }}>Group Progress</span>
                    <span>{room.goal_progress || 0}%</span>
                  </div>
                  <input type="range" min={0} max={100} value={room.goal_progress || 0} onChange={(e) => handleProgress(room, Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--violet)' }} />
                </div>

                {/* Members */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.76rem', color: 'var(--text-2)' }}>
                    <Users size={14} color="var(--cyan)" /> {activeMembers.length} active participant{activeMembers.length === 1 ? '' : 's'}
                  </div>
                  {!myMember || myMember.status === 'invited' ? (
                    <button type="button" className="btn-success" style={{ padding: '0.35rem 0.75rem', fontSize: '0.76rem' }} onClick={() => joinRoomAPI(room.id).then(() => { showToast('Joined room!', 'success'); loadAll(); }).catch((err) => showToast(err.message, 'error'))}>
                      Join Room
                    </button>
                  ) : !isHost && (
                    <button type="button" className="btn-secondary" style={{ padding: '0.35rem 0.7rem', fontSize: '0.75rem' }} onClick={() => leaveRoomAPI(room.id).then(() => { showToast('Left room.', 'info'); loadAll(); }).catch((err) => showToast(err.message, 'error'))}>
                      <LogOut size={13} /> Leave
                    </button>
                  )}
                </div>

                {/* Host invite & resource link */}
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', paddingTop: '0.6rem', borderTop: '1px solid var(--border)' }}>
                  {isHost && friends.length > 0 && (
                    <select className="form-select" style={{ flex: 1, minWidth: '140px', padding: '0.4rem 0.65rem', fontSize: '0.76rem' }} defaultValue="" onChange={(e) => { handleInvite(room.id, e.target.value); e.target.value = ''; }}>
                      <option value="">+ Invite Friend</option>
                      {friends.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </select>
                  )}
                  {myFiles.length > 0 && (
                    <select className="form-select" style={{ flex: 1, minWidth: '140px', padding: '0.4rem 0.65rem', fontSize: '0.76rem' }} defaultValue="" onChange={(e) => { handleShareResource(room.id, e.target.value); e.target.value = ''; }}>
                      <option value="">+ Link Resource</option>
                      {myFiles.map((f) => <option key={f.id} value={f.id}>{f.title}</option>)}
                    </select>
                  )}
                </div>

                {(room.study_room_resources || []).length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                    {room.study_room_resources.map((rr) => (
                      <span key={rr.id} className="status-badge" style={{ background: 'var(--info-soft)', color: 'var(--info)' }}>
                        <FolderPlus size={11} /> {rr.file?.title || 'Shared file'}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal-content" style={{ maxWidth: '500px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Create Virtual Study Room</h3>
              <button type="button" className="close-btn" onClick={() => setShowCreate(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleCreate} className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div>
                <label className="form-label">Room Title *</label>
                <input className="form-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. DSA Late-Night Sprint" required />
              </div>
              <div className="two-col-grid">
                <div>
                  <label className="form-label">Subject</label>
                  <input className="form-input" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Algorithms" />
                </div>
                <div>
                  <label className="form-label">Pomodoro (Minutes)</label>
                  <input type="number" min={5} max={120} className="form-input" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="form-label">Shared Study Goal</label>
                <input className="form-input" value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Finish 5 DP problems together" />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem', color: 'var(--text-2)', cursor: 'pointer' }}>
                <input type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} style={{ accentColor: 'var(--violet)' }} />
                Private room (invite-only)
              </label>
              {friends.length > 0 && (
                <div>
                  <label className="form-label">Invite Accepted Friends</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', maxHeight: '120px', overflowY: 'auto' }}>
                    {friends.map((f) => (
                      <label key={f.id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.83rem', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={selectedFriends.includes(f.id)}
                          onChange={() => setSelectedFriends((prev) => prev.includes(f.id) ? prev.filter((id) => id !== f.id) : [...prev, f.id])}
                          style={{ accentColor: 'var(--violet)' }}
                        />
                        {f.name}
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                <button type="button" className="btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" className="btn-primary"><UserPlus size={15} /> Create Room</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

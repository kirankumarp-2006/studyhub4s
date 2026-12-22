import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useResearch } from '../../context/ResearchContext';
import { UserAvatar } from '../Common/UserAvatar';
import {
  fetchStudentProfileAPI,
  sendFriendRequestAPI,
  acceptFriendRequestAPI,
  rejectFriendRequestAPI,
  removeFriendAPI,
  getSignedFileAccessAPI,
  formatBytes
} from '../../services/api';
import {
  ArrowLeft, UserPlus, Clock, Check, X, UserCheck, UserX,
  GraduationCap, BookOpen, Target, FileText, Download, Eye, Lock
} from 'lucide-react';

export const StudentProfileView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast, refreshNotifications } = useResearch();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchStudentProfileAPI(id);
      setProfile(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleAction = async (fn, msg, type = 'success') => {
    setBusy(true);
    try {
      await fn();
      showToast(msg, type);
      await loadProfile();
      refreshNotifications();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenFile = async (fileId, download = false) => {
    try {
      const res = await getSignedFileAccessAPI(fileId, download);
      window.open(res.data.signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="empty-state">
        <div className="spinner" />
        <p style={{ color: 'var(--text-2)', fontSize: '0.88rem' }}>Loading student profile…</p>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="glass-panel empty-state" style={{ borderRadius: '24px' }}>
        <h3 style={{ fontWeight: 800 }}>Profile Unavailable</h3>
        <p style={{ color: 'var(--text-2)', fontSize: '0.88rem' }}>{error || 'Student not found.'}</p>
        <button type="button" className="btn-secondary" onClick={() => navigate('/friends')}>
          <ArrowLeft size={16} /> Back to Friends
        </button>
      </div>
    );
  }

  const isConnected = profile.relationship_status === 'connected';
  const isSelf = profile.relationship_status === 'self';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '940px' }}>
      <button
        type="button"
        className="btn-secondary"
        style={{ width: 'fit-content' }}
        onClick={() => navigate('/friends')}
      >
        <ArrowLeft size={16} /> Back to Friends & Network
      </button>

      {/* Profile Header */}
      <div
        className="glass-panel"
        style={{
          padding: '1.75rem',
          borderRadius: '24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1.25rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
          <UserAvatar
            src={profile.avatar}
            name={profile.name}
            size={84}
            border="3px solid var(--violet)"
          />
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif" }}>
              {profile.name}
            </h2>
            <p style={{ color: 'var(--text-2)', fontSize: '0.9rem', fontWeight: 600, marginTop: '0.15rem' }}>
              {[profile.course, profile.branch, profile.semester].filter(Boolean).join(' · ') || profile.standard || 'Student'}
            </p>
            {profile.college_name && (
              <p style={{ color: 'var(--text-3)', fontSize: '0.82rem', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <GraduationCap size={14} /> {profile.college_name}
              </p>
            )}
            {isConnected && profile.email && (
              <p style={{ color: 'var(--text-3)', fontSize: '0.78rem', marginTop: '0.15rem' }}>
                {profile.email}
              </p>
            )}
          </div>
        </div>

        {/* Relationship Action Button */}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {isSelf && (
            <button type="button" className="btn-secondary" onClick={() => navigate('/profile')}>
              Edit My Profile
            </button>
          )}
          {profile.relationship_status === 'none' && (
            <button
              type="button"
              className="pinterest-btn"
              disabled={busy}
              onClick={() => handleAction(() => sendFriendRequestAPI(profile.id), `Friend request sent to ${profile.name}!`)}
            >
              <UserPlus size={16} /> Add Friend
            </button>
          )}
          {profile.relationship_status === 'request_sent' && (
            <button type="button" className="btn-secondary" disabled>
              <Clock size={16} /> Request Sent
            </button>
          )}
          {profile.relationship_status === 'incoming_request' && (
            <>
              <button
                type="button"
                className="btn-success"
                disabled={busy}
                onClick={() => handleAction(() => acceptFriendRequestAPI(profile.pending_request_id), `Connected with ${profile.name}!`)}
              >
                <Check size={16} /> Accept Request
              </button>
              <button
                type="button"
                className="btn-danger"
                disabled={busy}
                onClick={() => handleAction(() => rejectFriendRequestAPI(profile.pending_request_id), 'Request rejected.', 'info')}
              >
                <UserX size={16} /> Reject
              </button>
            </>
          )}
          {isConnected && (
            <>
              <span className="btn-success" style={{ cursor: 'default' }}>
                <UserCheck size={16} /> Connected
              </span>
              <button
                type="button"
                className="btn-danger"
                disabled={busy}
                onClick={() => handleAction(() => removeFriendAPI(profile.id), `Disconnected from ${profile.name}.`, 'info')}
              >
                <X size={15} /> Remove Friend
              </button>
            </>
          )}
        </div>
      </div>

      {/* Academic Info */}
      <div className="two-col-grid">
        <div className="glass-panel" style={{ padding: '1.35rem', borderRadius: '20px' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <BookOpen size={17} color="#6366f1" /> Academic Profile
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.85rem', color: 'var(--text-2)' }}>
            {profile.bio && <p style={{ lineHeight: 1.55, marginBottom: '0.4rem' }}>{profile.bio}</p>}
            <div><strong>Year / Standard:</strong> {profile.standard || '—'}</div>
            <div><strong>Skill Level:</strong> {profile.skill_level || '—'}</div>
            <div><strong>Career Goal:</strong> {profile.target_career || '—'}</div>
            {profile.learning_goals && <div><strong>Goals:</strong> {profile.learning_goals}</div>}
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '1.35rem', borderRadius: '20px' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Target size={17} color="#8055F6" /> Study Interests
          </h3>
          {Array.isArray(profile.interests) && profile.interests.length > 0 ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
              {profile.interests.map((item) => (
                <span
                  key={item}
                  style={{ fontSize: '0.78rem', padding: '0.3rem 0.7rem', borderRadius: '99px', background: 'rgba(99,102,241,0.14)', color: '#818cf8', fontWeight: 600 }}
                >
                  {item}
                </span>
              ))}
            </div>
          ) : (
            <p style={{ color: 'var(--text-3)', fontSize: '0.84rem' }}>No interests listed yet.</p>
          )}
        </div>
      </div>

      {/* Shared Academic Files */}
      <div className="glass-panel" style={{ padding: '1.4rem', borderRadius: '20px' }}>
        <h3 style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <FileText size={18} color="#0ea5e9" /> Shared Academic Resources
        </h3>

        {!isConnected && !isSelf ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '1.25rem', borderRadius: '14px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)', color: 'var(--text-2)', fontSize: '0.86rem' }}>
            <Lock size={18} color="#f59e0b" />
            <span>
              Connect with <strong>{profile.name}</strong> to view academic files they choose to share with you.
            </span>
          </div>
        ) : (profile.shared_files || []).length === 0 ? (
          <p style={{ color: 'var(--text-3)', fontSize: '0.86rem' }}>
            No academic files have been shared with you yet.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {profile.shared_files.map((file) => (
              <div
                key={file.id}
                style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  flexWrap: 'wrap', gap: '0.75rem',
                  padding: '0.9rem 1rem', borderRadius: '14px',
                  background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)'
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{file.title}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-3)', marginTop: '0.15rem' }}>
                    {(file.file_type || 'file').toUpperCase()} · {formatBytes(file.file_size_bytes)} · {file.category} · {new Date(file.created_at).toLocaleDateString()}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.45rem' }}>
                  <button type="button" className="btn-secondary" style={{ padding: '0.4rem 0.75rem', fontSize: '0.78rem' }} onClick={() => handleOpenFile(file.id, false)}>
                    <Eye size={14} /> View
                  </button>
                  <button type="button" className="pinterest-btn" style={{ padding: '0.4rem 0.85rem', fontSize: '0.78rem', borderRadius: '10px' }} onClick={() => handleOpenFile(file.id, true)}>
                    <Download size={14} /> Download
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

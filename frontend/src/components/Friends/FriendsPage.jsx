import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useResearch } from '../../context/ResearchContext';
import { UserAvatar } from '../Common/UserAvatar';
import {
  discoverStudentsAPI,
  fetchFriendsAPI,
  fetchFriendRequestsAPI,
  sendFriendRequestAPI,
  acceptFriendRequestAPI,
  rejectFriendRequestAPI,
  cancelFriendRequestAPI,
  removeFriendAPI
} from '../../services/api';
import {
  Users, UserPlus, UserCheck, UserX, Search, Clock,
  FolderOpen, GraduationCap, Check, X, Trash2, Eye, Send, Inbox
} from 'lucide-react';

export const FriendsPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast, refreshNotifications } = useResearch();

  const initialTab = searchParams.get('tab') || 'discover';
  const [activeTab, setActiveTab] = useState(
    ['discover', 'requests', 'friends'].includes(initialTab) ? initialTab : 'discover'
  );

  // Discover state
  const [discoverQuery, setDiscoverQuery] = useState('');
  const [students, setStudents] = useState([]);
  const [loadingDiscover, setLoadingDiscover] = useState(false);

  // Requests state
  const [incoming, setIncoming] = useState([]);
  const [outgoing, setOutgoing] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(false);

  // Friends state
  const [friends, setFriends] = useState([]);
  const [friendSearch, setFriendSearch] = useState('');
  const [loadingFriends, setLoadingFriends] = useState(false);

  // Action busy tracker & remove confirmation
  const [busyId, setBusyId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(null);
  const [justConnectedBanner, setJustConnectedBanner] = useState('');

  const changeTab = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const loadDiscover = useCallback(async (q = '') => {
    setLoadingDiscover(true);
    setErrorMsg('');
    try {
      const res = await discoverStudentsAPI(q);
      setStudents(res.data || []);
    } catch (err) {
      setErrorMsg(err.message);
      setStudents([]);
    } finally {
      setLoadingDiscover(false);
    }
  }, []);

  const loadRequests = useCallback(async () => {
    setLoadingRequests(true);
    setErrorMsg('');
    try {
      const res = await fetchFriendRequestsAPI();
      setIncoming(res.data?.incoming || []);
      setOutgoing(res.data?.outgoing || []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoadingRequests(false);
    }
  }, []);

  const loadFriends = useCallback(async (q = '') => {
    setLoadingFriends(true);
    setErrorMsg('');
    try {
      const res = await fetchFriendsAPI(q);
      setFriends(res.data || []);
    } catch (err) {
      setErrorMsg(err.message);
      setFriends([]);
    } finally {
      setLoadingFriends(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
    loadFriends();
  }, [loadRequests, loadFriends]);

  useEffect(() => {
    if (activeTab === 'discover') {
      const timer = setTimeout(() => loadDiscover(discoverQuery), 250);
      return () => clearTimeout(timer);
    }
    if (activeTab === 'requests') loadRequests();
    if (activeTab === 'friends') loadFriends(friendSearch);
  }, [activeTab, discoverQuery, friendSearch, loadDiscover, loadRequests, loadFriends]);

  const handleSendRequest = async (targetUser) => {
    setBusyId(targetUser.id);
    try {
      await sendFriendRequestAPI(targetUser.id);
      showToast(`Friend request sent to ${targetUser.name}!`, 'success');
      setStudents((prev) =>
        prev.map((s) => (s.id === targetUser.id ? { ...s, relationship_status: 'request_sent' } : s))
      );
      loadRequests();
      refreshNotifications();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleAccept = async (requestId, name) => {
    setBusyId(requestId);
    try {
      await acceptFriendRequestAPI(requestId);
      setJustConnectedBanner(`Connected with ${name || 'your classmate'}!`);
      setTimeout(() => setJustConnectedBanner(''), 3500);
      showToast(`You are now connected with ${name || 'this student'}!`, 'success');
      await Promise.all([loadRequests(), loadFriends(), loadDiscover(discoverQuery)]);
      refreshNotifications();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (requestId) => {
    setBusyId(requestId);
    try {
      await rejectFriendRequestAPI(requestId);
      showToast('Friend request rejected.', 'info');
      await Promise.all([loadRequests(), loadDiscover(discoverQuery)]);
      refreshNotifications();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelOutgoing = async (requestId) => {
    setBusyId(requestId);
    try {
      await cancelFriendRequestAPI(requestId);
      showToast('Request cancelled.', 'info');
      await Promise.all([loadRequests(), loadDiscover(discoverQuery)]);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmRemoveFriend = async () => {
    if (!confirmRemove) return;
    setBusyId(confirmRemove.id);
    try {
      await removeFriendAPI(confirmRemove.id);
      showToast(`Disconnected from ${confirmRemove.name}. Shared file access revoked.`, 'info');
      setConfirmRemove(null);
      await Promise.all([loadFriends(friendSearch), loadDiscover(discoverQuery)]);
      refreshNotifications();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const renderRelationshipAction = (student) => {
    const busy = busyId === student.id || busyId === student.pending_request_id;
    switch (student.relationship_status) {
      case 'connected':
        return (
          <button
            type="button"
            className="btn-success"
            onClick={() => navigate(`/students/${student.id}`)}
          >
            <UserCheck size={15} /> Connected
          </button>
        );
      case 'request_sent':
        return (
          <button type="button" className="btn-secondary" disabled>
            <Clock size={15} /> Request Sent
          </button>
        );
      case 'incoming_request':
        return (
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button
              type="button"
              className="pinterest-btn"
              style={{ padding: '0.5rem 0.9rem', fontSize: '0.8rem', borderRadius: '10px' }}
              disabled={busy}
              onClick={() => handleAccept(student.pending_request_id, student.name)}
            >
              <Check size={14} /> Accept Request
            </button>
            <button
              type="button"
              className="btn-danger"
              style={{ padding: '0.5rem 0.65rem' }}
              disabled={busy}
              onClick={() => handleReject(student.pending_request_id)}
              title="Reject"
            >
              <X size={14} />
            </button>
          </div>
        );
      default:
        return (
          <button
            type="button"
            className="pinterest-btn"
            style={{ padding: '0.5rem 0.95rem', fontSize: '0.82rem', borderRadius: '10px' }}
            disabled={busy}
            onClick={() => handleSendRequest(student)}
          >
            <UserPlus size={15} /> Add Friend
          </button>
        );
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header Banner */}
      <div
        className="glass-panel"
        style={{
          padding: '1.5rem 1.75rem',
          borderRadius: '24px',
          background: 'linear-gradient(135deg, rgba(99,102,241,0.14) 0%, rgba(128, 85, 246,0.1) 100%)',
          border: '1px solid rgba(99,102,241,0.25)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem'
        }}
      >
        <div>
          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#818cf8', textTransform: 'uppercase', letterSpacing: '1px' }}>
            Academic Social Network
          </span>
          <h2 style={{ fontSize: '1.45rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginTop: '0.2rem' }}>
            Friends & Connections
          </h2>
          <p style={{ color: 'var(--text-2)', fontSize: '0.86rem', marginTop: '0.25rem' }}>
            Connect with classmates to securely share notes, PDFs, question papers, and project documents.
          </p>
        </div>

        <button
          type="button"
          className="btn-secondary"
          onClick={() => navigate('/shared-files')}
        >
          <FolderOpen size={16} /> Shared Files
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`category-pill ${activeTab === 'discover' ? 'active' : ''}`}
          onClick={() => changeTab('discover')}
        >
          <Search size={15} /> Discover Students
        </button>
        <button
          type="button"
          className={`category-pill ${activeTab === 'requests' ? 'active' : ''}`}
          onClick={() => changeTab('requests')}
        >
          <Inbox size={15} /> Incoming Requests {incoming.length > 0 ? `(${incoming.length})` : ''}
        </button>
        <button
          type="button"
          className={`category-pill ${activeTab === 'friends' ? 'active' : ''}`}
          onClick={() => changeTab('friends')}
        >
          <Users size={15} /> My Friends ({friends.length})
        </button>
      </div>

      {justConnectedBanner && (
        <div
          className="connect-confirm-pop"
          style={{
            padding: '0.85rem 1.15rem',
            borderRadius: '14px',
            background: 'var(--success-soft)',
            border: '1px solid rgba(25,201,149,0.45)',
            color: 'var(--success)',
            fontSize: '0.86rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '0.55rem'
          }}
        >
          <UserCheck size={18} /> {justConnectedBanner} You can now share academic files securely.
        </div>
      )}

      {errorMsg && (
        <div
          style={{
            padding: '0.85rem 1.1rem',
            borderRadius: '14px',
            background: 'rgba(239,68,68,0.1)',
            border: '1px solid rgba(239,68,68,0.3)',
            color: '#ef4444',
            fontSize: '0.85rem',
            fontWeight: 600
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* ── TAB 1: DISCOVER STUDENTS ── */}
      {activeTab === 'discover' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="glass-panel" style={{ padding: '1rem', borderRadius: '18px' }}>
            <div style={{ position: 'relative' }}>
              <Search size={17} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} />
              <input
                type="search"
                className="form-input"
                placeholder="Search students by name, email, college, course, or branch..."
                value={discoverQuery}
                onChange={(e) => setDiscoverQuery(e.target.value)}
                style={{ paddingLeft: '2.75rem', borderRadius: '12px' }}
              />
            </div>
          </div>

          {loadingDiscover ? (
            <div className="empty-state"><div className="spinner" /><p style={{ color: 'var(--text-2)', fontSize: '0.86rem' }}>Searching students…</p></div>
          ) : students.length === 0 ? (
            <div className="glass-panel empty-state" style={{ borderRadius: '20px' }}>
              <div className="empty-state-icon"><Users size={30} /></div>
              <h4 style={{ fontWeight: 800 }}>No students found</h4>
              <p style={{ color: 'var(--text-2)', fontSize: '0.85rem', maxWidth: '340px' }}>
                {discoverQuery
                  ? `No discoverable students match "${discoverQuery}". Try another name, email, or course.`
                  : 'Once other students sign up on StudyHub AI, they will appear here.'}
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '1rem' }}>
              {students.map((student) => (
                <div
                  key={student.id}
                  className="glass-panel card-3d-hover"
                  style={{ padding: '1.25rem', borderRadius: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem' }}
                >
                  <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'flex-start' }}>
                    <UserAvatar
                      src={student.avatar}
                      name={student.name}
                      size={52}
                      border="2px solid var(--border-bright)"
                      onClick={() => navigate(`/students/${student.id}`)}
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <h4
                        onClick={() => navigate(`/students/${student.id}`)}
                        style={{ fontSize: '1rem', fontWeight: 800, cursor: 'pointer', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                      >
                        {student.name}
                      </h4>
                      <p style={{ fontSize: '0.78rem', color: 'var(--text-2)', marginTop: '0.15rem' }}>
                        {[student.course, student.branch].filter(Boolean).join(' · ') || student.standard || 'College Student'}
                      </p>
                      {student.college_name && (
                        <p style={{ fontSize: '0.74rem', color: 'var(--text-3)', marginTop: '0.15rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                          <GraduationCap size={13} /> {student.college_name}
                        </p>
                      )}
                    </div>
                  </div>

                  {Array.isArray(student.interests) && student.interests.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                      {student.interests.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          style={{ fontSize: '0.68rem', padding: '0.15rem 0.5rem', borderRadius: '99px', background: 'rgba(99,102,241,0.14)', color: '#818cf8', fontWeight: 600 }}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border)' }}>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ padding: '0.45rem 0.8rem', fontSize: '0.78rem' }}
                      onClick={() => navigate(`/students/${student.id}`)}
                    >
                      <Eye size={14} /> Profile
                    </button>
                    {renderRelationshipAction(student)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── TAB 2: INCOMING & OUTGOING REQUESTS ── */}
      {activeTab === 'requests' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="glass-panel" style={{ padding: '1.4rem', borderRadius: '20px' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Inbox size={18} color="#6366f1" /> Incoming Friend Requests ({incoming.length})
            </h3>
            {loadingRequests ? (
              <div className="empty-state" style={{ padding: '2rem' }}><div className="spinner" /></div>
            ) : incoming.length === 0 ? (
              <p style={{ color: 'var(--text-3)', fontSize: '0.86rem', padding: '1rem 0' }}>
                No pending incoming requests right now.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {incoming.map((req) => (
                  <div
                    key={req.id}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      flexWrap: 'wrap', gap: '1rem',
                      padding: '1rem', borderRadius: '16px',
                      background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)'
                    }}
                  >
                    <div
                      onClick={() => navigate(`/students/${req.sender?.id}`)}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', cursor: 'pointer', flex: 1, minWidth: '200px' }}
                    >
                      <UserAvatar
                        src={req.sender?.avatar}
                        name={req.sender?.name || 'Student'}
                        size={48}
                        border="2px solid var(--violet)"
                      />
                      <div>
                        <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>{req.sender?.name || 'Student'}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-2)' }}>
                          {[req.sender?.course, req.sender?.branch, req.sender?.college_name].filter(Boolean).join(' · ') || 'Student'}
                        </div>
                        {req.message && (
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-3)', fontStyle: 'italic', marginTop: '0.2rem' }}>
                            "{req.message}"
                          </div>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button
                        type="button"
                        className="btn-success"
                        disabled={busyId === req.id}
                        onClick={() => handleAccept(req.id, req.sender?.name)}
                      >
                        <Check size={15} /> Accept
                      </button>
                      <button
                        type="button"
                        className="btn-danger"
                        disabled={busyId === req.id}
                        onClick={() => handleReject(req.id)}
                      >
                        <UserX size={15} /> Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="glass-panel" style={{ padding: '1.4rem', borderRadius: '20px' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Send size={17} color="var(--text-2)" /> Sent Requests ({outgoing.length})
            </h3>
            {outgoing.length === 0 ? (
              <p style={{ color: 'var(--text-3)', fontSize: '0.86rem', padding: '0.75rem 0' }}>
                You have no outgoing pending friend requests.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {outgoing.map((req) => (
                  <div
                    key={req.id}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      flexWrap: 'wrap', gap: '0.75rem',
                      padding: '0.85rem 1rem', borderRadius: '14px',
                      background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)'
                    }}
                  >
                    <div
                      onClick={() => navigate(`/students/${req.receiver?.id}`)}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}
                    >
                      <UserAvatar
                        src={req.receiver?.avatar}
                        name={req.receiver?.name || 'Student'}
                        size={40}
                      />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{req.receiver?.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>
                          Pending since {new Date(req.created_at).toLocaleDateString()}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={busyId === req.id}
                      onClick={() => handleCancelOutgoing(req.id)}
                    >
                      <X size={14} /> Cancel
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── TAB 3: MY FRIENDS ── */}
      {activeTab === 'friends' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="glass-panel" style={{ padding: '1rem', borderRadius: '18px' }}>
            <div style={{ position: 'relative' }}>
              <Search size={17} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} />
              <input
                type="search"
                className="form-input"
                placeholder="Search your connected friends..."
                value={friendSearch}
                onChange={(e) => setFriendSearch(e.target.value)}
                style={{ paddingLeft: '2.75rem', borderRadius: '12px' }}
              />
            </div>
          </div>

          {loadingFriends ? (
            <div className="empty-state"><div className="spinner" /></div>
          ) : friends.length === 0 ? (
            <div className="glass-panel empty-state" style={{ borderRadius: '20px' }}>
              <div className="empty-state-icon"><Users size={30} /></div>
              <h4 style={{ fontWeight: 800 }}>No connections yet</h4>
              <p style={{ color: 'var(--text-2)', fontSize: '0.85rem', maxWidth: '340px' }}>
                Discover classmates and send a friend request to start collaborating and sharing study files.
              </p>
              <button
                type="button"
                className="pinterest-btn"
                style={{ borderRadius: '12px' }}
                onClick={() => changeTab('discover')}
              >
                <Search size={16} /> Discover Students
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem' }}>
              {friends.map((friend) => (
                <div
                  key={friend.id}
                  className="glass-panel"
                  style={{ padding: '1.25rem', borderRadius: '20px', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}
                >
                  <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'center' }}>
                    <UserAvatar
                      src={friend.avatar}
                      name={friend.name}
                      size={50}
                      border="2px solid var(--success)"
                      onClick={() => navigate(`/students/${friend.id}`)}
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <h4
                        onClick={() => navigate(`/students/${friend.id}`)}
                        style={{ fontSize: '0.98rem', fontWeight: 800, cursor: 'pointer', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                      >
                        {friend.name}
                      </h4>
                      <p style={{ fontSize: '0.76rem', color: 'var(--text-2)' }}>
                        {[friend.course, friend.branch].filter(Boolean).join(' · ') || friend.college_name || 'Connected peer'}
                      </p>
                      <span className="status-badge" style={{ marginTop: '0.3rem', background: 'rgba(14,165,233,0.14)', color: '#0ea5e9' }}>
                        <FolderOpen size={12} /> {friend.shared_resources_count || 0} shared file{friend.shared_resources_count === 1 ? '' : 's'}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', paddingTop: '0.75rem', borderTop: '1px solid var(--border)' }}>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ flex: 1, justifyContent: 'center', fontSize: '0.78rem', padding: '0.45rem' }}
                      onClick={() => navigate(`/students/${friend.id}`)}
                    >
                      <Eye size={14} /> Profile
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ flex: 1, justifyContent: 'center', fontSize: '0.78rem', padding: '0.45rem' }}
                      onClick={() => navigate(`/shared-files?tab=shared-with-me&owner=${friend.id}`)}
                    >
                      <FolderOpen size={14} /> Files
                    </button>
                    <button
                      type="button"
                      className="btn-danger"
                      style={{ padding: '0.45rem 0.65rem' }}
                      onClick={() => setConfirmRemove(friend)}
                      title="Remove Connection"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Remove Connection Confirmation Modal */}
      {confirmRemove && (
        <div className="modal-backdrop" onClick={() => setConfirmRemove(null)}>
          <div className="modal-content" style={{ maxWidth: '430px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Remove Connection</h3>
              <button type="button" className="close-btn" onClick={() => setConfirmRemove(null)}><X size={18} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-2)', lineHeight: 1.6 }}>
                Are you sure you want to disconnect from <strong>{confirmRemove.name}</strong>?
                All academic files shared solely through this connection will be <strong>immediately revoked</strong> in both directions.
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                <button type="button" className="btn-secondary" onClick={() => setConfirmRemove(null)}>Cancel</button>
                <button
                  type="button"
                  className="btn-danger"
                  disabled={busyId === confirmRemove.id}
                  onClick={handleConfirmRemoveFriend}
                >
                  <Trash2 size={15} /> Remove & Revoke Access
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

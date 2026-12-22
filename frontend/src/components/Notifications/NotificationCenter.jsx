import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useResearch } from '../../context/ResearchContext';
import {
  markNotificationReadAPI,
  markAllNotificationsReadAPI,
  deleteNotificationAPI
} from '../../services/api';
import {
  Bell, UserPlus, UserCheck, FileUp, ShieldOff, Clock,
  Sparkles, X, CheckCheck, Trash2
} from 'lucide-react';

const NOTIF_META = {
  friend_request: { icon: UserPlus, color: '#8055F6', bg: 'rgba(128,85,246,0.16)' },
  friend_accepted: { icon: UserCheck, color: '#19C995', bg: 'rgba(25,201,149,0.16)' },
  file_shared: { icon: FileUp, color: '#25C8F5', bg: 'rgba(37,200,245,0.16)' },
  file_revoked: { icon: ShieldOff, color: '#FF647C', bg: 'rgba(255,100,124,0.16)' },
  reminder: { icon: Clock, color: '#F5B94C', bg: 'rgba(245,185,76,0.16)' },
  system: { icon: Sparkles, color: '#A78BFA', bg: 'rgba(167,139,250,0.16)' }
};

export const NotificationCenter = () => {
  const navigate = useNavigate();
  const {
    showToast,
    notifications,
    setNotifications,
    unreadNotificationsCount,
    setUnreadNotificationsCount,
    refreshNotifications
  } = useResearch();

  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleToggle = () => {
    const next = !isOpen;
    setIsOpen(next);
    if (next) refreshNotifications();
  };

  const handleMarkRead = async (notif) => {
    if (!notif.is_read) {
      setNotifications((prev) => prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n)));
      setUnreadNotificationsCount((c) => Math.max(0, c - 1));
      try {
        await markNotificationReadAPI(notif.id);
      } catch {
        refreshNotifications();
      }
    }
    if (notif.link) {
      setIsOpen(false);
      navigate(notif.link);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadNotificationsCount === 0) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadNotificationsCount(0);
    try {
      await markAllNotificationsReadAPI();
      showToast('All notifications marked as read.', 'success');
    } catch {
      refreshNotifications();
      showToast('Could not mark notifications as read.', 'error');
    }
  };

  const handleDelete = async (e, id, wasUnread) => {
    e.stopPropagation();
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (wasUnread) setUnreadNotificationsCount((c) => Math.max(0, c - 1));
    try {
      await deleteNotificationAPI(id);
    } catch {
      refreshNotifications();
    }
  };

  const formatTimeAgo = (iso) => {
    if (!iso) return '';
    const diffSec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return new Date(iso).toLocaleDateString();
  };

  return (
    <div style={{ position: 'relative' }} ref={dropdownRef}>
      <button
        type="button"
        className="icon-btn"
        onClick={handleToggle}
        title="Notifications"
        aria-label="Notifications"
        style={{ position: 'relative' }}
      >
        <Bell size={19} />
        {unreadNotificationsCount > 0 && (
          <span
            style={{
              position: 'absolute', top: '-2px', right: '-2px',
              minWidth: '18px', height: '18px', padding: '0 4px',
              borderRadius: '99px', background: '#8055F6', color: '#fff',
              fontSize: '0.65rem', fontWeight: 800,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              border: '2px solid var(--bg-1)'
            }}
          >
            {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          className="glass-panel"
          style={{
            position: 'absolute', right: 0, top: 'calc(100% + 10px)',
            width: 'min(370px, calc(100vw - 2rem))',
            borderRadius: '20px', padding: '1rem',
            zIndex: 9999, boxShadow: '0 16px 48px rgba(0,0,0,0.55)',
            border: '1px solid var(--border-bright)',
            background: 'var(--bg-2)'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border)', marginBottom: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Bell size={16} color="var(--red)" />
              <span style={{ fontWeight: 800, fontSize: '0.95rem', fontFamily: "'Outfit', sans-serif" }}>
                Notifications
              </span>
              {unreadNotificationsCount > 0 && (
                <span style={{ fontSize: '0.68rem', padding: '0.12rem 0.5rem', borderRadius: '99px', background: 'rgba(128, 85, 246,0.16)', color: '#25C8F5', fontWeight: 800 }}>
                  {unreadNotificationsCount} new
                </span>
              )}
            </div>
            {unreadNotificationsCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                style={{
                  background: 'none', border: 'none', color: 'var(--text-2)',
                  fontSize: '0.74rem', fontWeight: 600, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: '0.25rem'
                }}
              >
                <CheckCheck size={14} /> Mark all read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--text-3)', fontSize: '0.84rem' }}>
              <Bell size={28} style={{ opacity: 0.4, margin: '0 auto 0.5rem' }} />
              <p style={{ fontWeight: 600 }}>You're all caught up!</p>
              <p style={{ fontSize: '0.76rem', marginTop: '0.2rem' }}>
                Friend requests and file sharing updates will appear here.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '360px', overflowY: 'auto' }}>
              {notifications.map((n) => {
                const meta = NOTIF_META[n.type] || NOTIF_META.system;
                const Icon = meta.icon;
                return (
                  <div
                    key={n.id}
                    onClick={() => handleMarkRead(n)}
                    style={{
                      background: n.is_read ? 'transparent' : 'rgba(128, 85, 246,0.06)',
                      border: `1px solid ${n.is_read ? 'var(--border)' : 'rgba(128, 85, 246,0.22)'}`,
                      borderRadius: '14px', padding: '0.75rem',
                      display: 'flex', gap: '0.7rem', alignItems: 'flex-start',
                      cursor: 'pointer', transition: 'background 0.15s'
                    }}
                  >
                    <div
                      style={{
                        width: '34px', height: '34px', borderRadius: '10px',
                        background: meta.bg, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        flexShrink: 0, marginTop: '2px'
                      }}
                    >
                      <Icon size={16} color={meta.color} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.4rem' }}>
                        <span style={{ fontWeight: n.is_read ? 600 : 800, fontSize: '0.83rem', color: 'var(--text-1)' }}>
                          {n.title}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleDelete(e, n.id, !n.is_read)}
                          style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', padding: '2px' }}
                          title="Delete notification"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                      <p style={{ fontSize: '0.76rem', color: 'var(--text-2)', lineHeight: 1.45, marginTop: '0.15rem' }}>
                        {n.message}
                      </p>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-3)', display: 'inline-block', marginTop: '0.3rem' }}>
                        {formatTimeAgo(n.created_at)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

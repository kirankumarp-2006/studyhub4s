import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useResearch } from '../../context/ResearchContext';
import { useAuth } from '../../context/AuthContext';
import { UserAvatar } from '../Common/UserAvatar';
import {
  LayoutDashboard,
  User,
  Settings,
  GraduationCap,
  LogOut,
  FolderKanban,
  Calendar,
  Image,
  Sparkles,
  Edit3,
  HelpCircle,
  Users,
  Share2,
  BookOpen,
  X,
  Trophy,
  Radio,
  Compass,
  Library,
  FileSearch
} from 'lucide-react';

export const Sidebar = ({ isOpen, onCloseMobile }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { projects, pendingRequestsCount } = useResearch();
  const { user, logout } = useAuth();

  const STUDY_NAV = [
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/courses', label: 'Courses', icon: BookOpen },
    { path: '/study-planner', label: 'Study Planner', icon: Calendar },
    { path: '/exam-prep', label: 'Smart Exam Prep', icon: GraduationCap, badge: 'New', badgeColor: 'var(--warning)' },
    { path: '/notes', label: 'Notes', icon: Edit3 },
    { path: '/gallery', label: 'Study Gallery', icon: Image },
    { path: '/projects', label: 'Projects', icon: FolderKanban, count: projects.length || undefined }
  ];

  const INNOVATION_NAV = [
    { path: '/studyverse', label: 'StudyVerse', icon: Trophy, badge: '3D', badgeColor: 'var(--violet)' },
    { path: '/ai-docs', label: 'AI Doc Assistant', icon: FileSearch, badge: 'AI', badgeColor: 'var(--cyan)' },
    { path: '/study-rooms', label: 'Study Rooms', icon: Radio },
    { path: '/roadmap', label: 'Skill Roadmap', icon: Compass },
    { path: '/assistant', label: 'AI Tutor Chat', icon: Sparkles }
  ];

  const COLLAB_NAV = [
    {
      path: '/friends',
      label: 'Friends & Network',
      icon: Users,
      badge: pendingRequestsCount > 0 ? String(pendingRequestsCount) : undefined,
      badgeColor: 'var(--violet)'
    },
    { path: '/shared-files', label: 'Shared Files', icon: Share2 },
    { path: '/campus-hub', label: 'Campus Hub', icon: Library }
  ];

  const ACCOUNT_NAV = [
    { path: '/profile', label: 'Profile', icon: User },
    { path: '/settings', label: 'Settings', icon: Settings },
    { path: '/help', label: 'Help & Support', icon: HelpCircle }
  ];

  const handleNavigate = (path) => {
    navigate(path);
    if (window.innerWidth < 1024 && onCloseMobile) {
      onCloseMobile();
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const renderGroup = (title, items) => (
    <div style={{ marginBottom: '0.85rem' }}>
      <div
        style={{
          fontSize: '0.64rem',
          fontWeight: 800,
          textTransform: 'uppercase',
          letterSpacing: '0.09em',
          color: 'var(--text-3)',
          padding: '0 0.7rem 0.35rem'
        }}
      >
        {title}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.18rem' }}>
        {items.map(({ path, label, icon: Icon, count, badge, badgeColor }) => {
          const isActive =
            location.pathname === path ||
            (path === '/friends' && location.pathname.startsWith('/students/'));
          return (
            <button
              key={path}
              type="button"
              onClick={() => handleNavigate(path)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.56rem 0.8rem',
                borderRadius: '12px',
                border: 'none',
                background: isActive ? 'var(--grad-primary)' : 'transparent',
                color: isActive ? '#FFFFFF' : 'var(--text-2)',
                fontWeight: isActive ? 700 : 500,
                fontSize: '0.84rem',
                cursor: 'pointer',
                transition: 'all 0.16s ease',
                boxShadow: isActive ? '0 4px 16px rgba(128,85,246,0.34)' : 'none',
                width: '100%',
                textAlign: 'left',
                fontFamily: 'inherit'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                <Icon size={16} style={{ flexShrink: 0 }} />
                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {label}
                </span>
              </div>

              {count !== undefined && (
                <span
                  style={{
                    fontSize: '0.66rem',
                    padding: '0.08rem 0.45rem',
                    borderRadius: '99px',
                    background: isActive ? 'rgba(255,255,255,0.24)' : 'var(--bg-elevated)',
                    color: isActive ? '#fff' : 'var(--text-2)',
                    fontWeight: 700
                  }}
                >
                  {count}
                </span>
              )}

              {badge && (
                <span
                  style={{
                    fontSize: '0.62rem',
                    padding: '0.1rem 0.42rem',
                    borderRadius: '99px',
                    background: isActive ? 'rgba(255,255,255,0.25)' : badgeColor || 'var(--violet)',
                    color: '#fff',
                    fontWeight: 800
                  }}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      {isOpen && (
        <div className="sidebar-mobile-backdrop" onClick={onCloseMobile} aria-hidden="true" />
      )}
      <aside className={`app-sidebar glass-panel ${isOpen ? 'open' : 'collapsed'}`}>
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0 0.35rem 1rem',
              borderBottom: '1px solid var(--border)',
              marginBottom: '0.9rem'
            }}
          >
            <div
              onClick={() => handleNavigate('/dashboard')}
              style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', cursor: 'pointer' }}
            >
              <div className="brand-icon" style={{ width: '36px', height: '36px' }}>
                <GraduationCap size={20} />
              </div>
              <div>
                <h1 style={{ fontSize: '1.08rem', fontWeight: 900, lineHeight: 1.1 }}>
                  Study<span className="gradient-text">Hub</span> AI
                </h1>
                <span style={{ fontSize: '0.66rem', color: 'var(--text-3)', fontWeight: 600 }}>
                  AI Learning OS
                </span>
              </div>
            </div>
            <button type="button" className="sidebar-mobile-close" onClick={onCloseMobile} aria-label="Close sidebar">
              <X size={18} />
            </button>
          </div>

          {renderGroup('Academics', STUDY_NAV)}
          {renderGroup('Innovation & AI', INNOVATION_NAV)}
          {renderGroup('Collaborate', COLLAB_NAV)}
          {renderGroup('Account', ACCOUNT_NAV)}
        </div>

        <div style={{ paddingTop: '0.8rem', borderTop: '1px solid var(--border)' }}>
          {user && (
            <div
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '0.5rem 0.55rem', borderRadius: '14px', background: 'var(--bg-elevated)'
              }}
            >
              <div onClick={() => handleNavigate('/profile')} style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', cursor: 'pointer', minWidth: 0 }}>
                <UserAvatar src={user.avatar} name={user.name} size={32} border="2px solid var(--violet)" />
                <div style={{ overflow: 'hidden' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.82rem', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden', maxWidth: '120px' }}>{user.name}</div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-3)', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden', maxWidth: '120px' }}>{user.course || user.standard || 'Student'}</div>
                </div>
              </div>
              <button type="button" onClick={handleLogout} title="Log Out" style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', padding: '6px' }}>
                <LogOut size={15} />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};

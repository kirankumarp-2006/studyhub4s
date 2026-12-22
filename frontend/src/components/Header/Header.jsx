import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useResearch } from '../../context/ResearchContext';
import { useAuth } from '../../context/AuthContext';
import { NotificationCenter } from '../Notifications/NotificationCenter';
import { UserAvatar } from '../Common/UserAvatar';
import { Search, Sun, Moon, User, X, LogOut, Menu } from 'lucide-react';

const SECTION_TITLES = {
  '/dashboard': 'Dashboard',
  '/courses': 'My Courses',
  '/projects': 'Projects & GitHub',
  '/study-planner': 'Study Planner & Exams',
  '/studyplanner': 'Study Planner & Exams',
  '/exam-prep': 'Smart Exam Preparation',
  '/notes': 'Notes & Favourites',
  '/gallery': 'Study Gallery',
  '/study-gallery': 'Study Gallery',
  '/studyverse': 'StudyVerse Gamification',
  '/study-rooms': 'Virtual Study Rooms',
  '/roadmap': 'Skill Roadmap',
  '/ai-docs': 'AI Document Assistant',
  '/campus-hub': 'Campus Resource Hub',
  '/friends': 'Friends & Connections',
  '/shared-files': 'Shared Academic Files',
  '/assistant': 'AI Tutor Chat',
  '/ai-assistant': 'AI Tutor Chat',
  '/research': 'Academic Research',
  '/documents': 'Documents & PDFs',
  '/gitconnect': 'GitConnect',
  '/profile': 'My Profile',
  '/settings': 'Settings',
  '/help': 'Help & Support'
};

const QUICK_ROUTES = [
  { path: '/dashboard', label: 'Dashboard', keywords: 'home overview progress stats' },
  { path: '/profile', label: 'My Profile & Avatar', keywords: 'account photo picture crop bio' },
  { path: '/courses', label: 'My Courses', keywords: 'subjects syllabus credits semester' },
  { path: '/notes', label: 'Notes & Favourites', keywords: 'notes favorites reminders markdown' },
  { path: '/study-planner', label: 'Study Planner & Exams', keywords: 'tasks schedule deadlines exams' },
  { path: '/exam-prep', label: 'Smart Exam Prep', keywords: 'quiz mcq weak topics practice' },
  { path: '/gallery', label: 'Study Gallery', keywords: 'images photos diagrams whiteboard' },
  { path: '/friends', label: 'Friends & Connections', keywords: 'peers students requests network' },
  { path: '/shared-files', label: 'Shared Academic Files', keywords: 'upload pdf share download' },
  { path: '/campus-hub', label: 'Campus Resource Hub', keywords: 'discover bookmark rate review' },
  { path: '/ai-docs', label: 'AI Document Assistant', keywords: 'pdf rag summarize questions' },
  { path: '/assistant', label: 'AI Tutor Chat', keywords: 'gemini chat flashcards tutor' },
  { path: '/studyverse', label: 'StudyVerse Gamification', keywords: 'xp level streak badges leaderboard' },
  { path: '/study-rooms', label: 'Virtual Study Rooms', keywords: 'pomodoro timer group study' },
  { path: '/roadmap', label: 'Skill Roadmap', keywords: 'dsa full stack ml cloud career' },
  { path: '/projects', label: 'Projects & GitHub', keywords: 'repos research code' },
  { path: '/settings', label: 'Settings', keywords: 'password privacy theme dark light' }
];

export const Header = ({ toggleSidebar }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { searchQuery, setSearchQuery, theme, toggleTheme } = useResearch();
  const { user, logout } = useAuth();
  const [searchFocused, setSearchFocused] = React.useState(false);

  const sectionTitle = location.pathname.startsWith('/students/')
    ? 'Student Profile'
    : SECTION_TITLES[location.pathname] || 'StudyHub AI';

  const trimmedSearch = searchQuery.trim().toLowerCase();
  const matchingRoutes = trimmedSearch
    ? QUICK_ROUTES.filter(
        (r) =>
          r.label.toLowerCase().includes(trimmedSearch) ||
          r.keywords.includes(trimmedSearch) ||
          r.path.includes(trimmedSearch)
      ).slice(0, 6)
    : [];

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter' && matchingRoutes.length > 0) {
      e.preventDefault();
      navigate(matchingRoutes[0].path);
      setSearchQuery('');
      setSearchFocused(false);
    } else if (e.key === 'Escape') {
      setSearchFocused(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="navbar glass-panel" style={{ borderRadius: '20px', marginBottom: '1.25rem', gap: '0.75rem', position: 'relative', zIndex: 120 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0 }}>
        <button
          type="button"
          className="icon-btn"
          onClick={toggleSidebar}
          title="Toggle Sidebar"
          aria-label="Toggle Sidebar"
          style={{ flexShrink: 0 }}
        >
          <Menu size={20} />
        </button>
        <div style={{ minWidth: 0 }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {sectionTitle}
          </h2>
          <p className="header-subtitle" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            Organize studies, connect with peers & share files securely
          </p>
        </div>
      </div>

      <div className="search-bar header-search-bar" style={{ maxWidth: '340px', position: 'relative' }}>
        <Search className="search-icon" size={16} />
        <input
          type="search"
          className="search-input"
          placeholder="Jump to notes, friends, files, AI..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
          onKeyDown={handleSearchKeyDown}
          style={{ padding: '0.62rem 1rem 0.62rem 2.6rem', fontSize: '0.86rem' }}
        />
        {searchQuery && (
          <button type="button" className="clear-search" onClick={() => setSearchQuery('')}>
            <X size={15} />
          </button>
        )}
        {searchFocused && trimmedSearch && (
          <div
            className="glass-panel"
            style={{
              position: 'absolute', top: 'calc(100% + 8px)', left: 0, right: 0,
              borderRadius: '14px', padding: '0.4rem', zIndex: 500,
              background: 'var(--bg-secondary)', border: '1px solid var(--border-bright)'
            }}
          >
            {matchingRoutes.length === 0 ? (
              <div style={{ padding: '0.55rem 0.75rem', fontSize: '0.8rem', color: 'var(--text-3)' }}>
                No matching page found for "{searchQuery}".
              </div>
            ) : (
              matchingRoutes.map((r) => (
                <button
                  key={r.path}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    navigate(r.path);
                    setSearchQuery('');
                    setSearchFocused(false);
                  }}
                  style={{
                    width: '100%', textAlign: 'left', padding: '0.55rem 0.75rem',
                    borderRadius: '10px', border: 'none', background: 'transparent',
                    color: 'var(--text-1)', fontSize: '0.83rem', fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  {r.label}
                </button>
              ))
            )}
          </div>
        )}
      </div>

      <div className="nav-actions" style={{ gap: '0.5rem', flexShrink: 0 }}>
        <NotificationCenter />

        <button
          type="button"
          className="icon-btn"
          onClick={toggleTheme}
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={() => navigate('/profile')}
          title={user ? `Profile (${user.name})` : 'User Profile'}
          style={{ overflow: 'hidden', padding: 0, border: 'none', background: 'transparent' }}
        >
          <UserAvatar src={user?.avatar} name={user?.name || 'Student'} size={38} border="2px solid var(--violet)" />
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className="header-logout-btn"
          title="Log Out"
        >
          <LogOut size={15} />
          <span className="header-logout-label">Log Out</span>
        </button>
      </div>
    </header>
  );
};

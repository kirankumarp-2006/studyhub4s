import React, { useState, useEffect } from 'react';
import { useResearch } from '../../context/ResearchContext';
import { useAuth } from '../../context/AuthContext';
import {
  RefreshCw, ExternalLink, Star, Code2,
  Calendar, CheckCircle2, AlertCircle, Search, ShieldCheck,
  Zap, FolderKanban, ArrowRight, Check, Link2, GitBranch
} from 'lucide-react';

const GithubIcon = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
    <path d="M9 18c-4.51 2-5-2-7-2" />
  </svg>
);

const GoogleIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.62z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
  </svg>
);

export const GitConnect = () => {
  const { user, updateProfile, loginWithGoogle } = useAuth();
  const { showToast } = useResearch();

  const [githubUser, setGithubUser] = useState(user?.githubUsername || '');
  const [repos, setRepos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('All');
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.githubUsername) {
      fetchUserRepos(user.githubUsername);
    }
  }, [user?.githubUsername]);

  const fetchUserRepos = async (username) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=50`);
      if (!res.ok) throw new Error('GitHub user or repositories not found. Please verify username.');
      const data = await res.json();
      setRepos(Array.isArray(data) ? data : []);
      showToast(`Successfully fetched ${data.length} GitHub repositories! 🚀`, 'success');
    } catch (err) {
      setError(err.message || 'Failed to fetch GitHub repositories');
      showToast('Error connecting to GitHub', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleConnect = (e) => {
    e.preventDefault();
    if (!githubUser.trim()) return;
    const cleanUser = githubUser.trim();
    updateProfile({ githubUsername: cleanUser, githubConnected: true });
    fetchUserRepos(cleanUser);
  };

  const handleDisconnect = () => {
    updateProfile({ githubUsername: '', githubConnected: false });
    setRepos([]);
    setGithubUser('');
    showToast('GitHub account disconnected.', 'info');
  };

  const languages = ['All', ...Array.from(new Set(repos.map(r => r.language).filter(Boolean)))];

  const filteredRepos = repos.filter(r => {
    const matchesSearch = r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.description && r.description.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesLang = selectedLanguage === 'All' || r.language === selectedLanguage;
    return matchesSearch && matchesLang;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* Banner Header */}
      <div
        className="glass-panel"
        style={{
          padding: '1.75rem 2rem', borderRadius: '24px',
          background: 'linear-gradient(135deg, rgba(36,41,46,0.9) 0%, rgba(99,102,241,0.15) 100%)',
          border: '1px solid rgba(255,255,255,0.12)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ width: '52px', height: '52px', borderRadius: '16px', background: '#24292e', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', border: '1px solid rgba(255,255,255,0.2)', boxShadow: '0 8px 24px rgba(0,0,0,0.4)' }}>
            <GithubIcon size={28} />
          </div>
          <div>
            <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#818cf8', textTransform: 'uppercase', letterSpacing: '1px' }}>
              GitConnect Integration 🐙
            </span>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginTop: '0.2rem' }}>
              Sync GitHub Repositories & Code Projects
            </h2>
            <p style={{ color: 'var(--text-2)', fontSize: '0.88rem', marginTop: '0.25rem' }}>
              Connect your GitHub or Google account to view, track, and showcase your software projects.
            </p>
          </div>
        </div>

        {user?.githubUsername && (
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <button
              type="button"
              className="pinterest-btn"
              onClick={() => fetchUserRepos(user.githubUsername)}
              disabled={loading}
              style={{ borderRadius: '12px', padding: '0.65rem 1.25rem' }}
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              <span>{loading ? 'Syncing...' : 'Sync Repos'}</span>
            </button>
            <button
              type="button"
              onClick={handleDisconnect}
              style={{ padding: '0.65rem 1.1rem', borderRadius: '12px', border: '1px solid rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.12)', color: '#ef4444', fontSize: '0.85rem', fontWeight: 700, cursor: 'pointer' }}
            >
              Disconnect
            </button>
          </div>
        )}
      </div>

      {/* NOT CONNECTED: Connection Form */}
      {!user?.githubUsername ? (
        <div className="glass-panel" style={{ padding: '2.5rem 2rem', borderRadius: '24px', maxWidth: '680px', margin: '0 auto', width: '100%', textAlign: 'center' }}>
          <div style={{ width: '64px', height: '64px', borderRadius: '20px', background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem', color: '#818cf8' }}>
            <Link2 size={32} />
          </div>
          <h3 style={{ fontSize: '1.3rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginBottom: '0.5rem' }}>
            Connect GitConnect
          </h3>
          <p style={{ color: 'var(--text-2)', fontSize: '0.9rem', lineHeight: 1.6, maxWidth: '480px', margin: '0 auto 1.75rem' }}>
            Choose your preferred authentication method below to connect GitConnect and sync your repository code.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem', maxWidth: '480px', margin: '0 auto' }}>

            {/* Continue with Google */}
            <button
              type="button"
              onClick={loginWithGoogle}
              style={{
                width: '100%',
                padding: '0.8rem 1.25rem',
                borderRadius: '12px',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                background: '#ffffff',
                color: '#1f2937',
                fontWeight: 700,
                fontSize: '0.92rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.65rem',
                boxShadow: '0 4px 14px rgba(0,0,0,0.15)',
                transition: 'all 0.2s ease',
              }}
            >
              <GoogleIcon size={18} />
              <span>Continue with Google</span>
            </button>

            {/* Divider */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--text-3)', fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.5px' }}>
              <div style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
              <span>OR CONNECT VIA GITHUB USERNAME</span>
              <div style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
            </div>

            {/* GitHub Username Input Form */}
            <form onSubmit={handleConnect} style={{ display: 'flex', gap: '0.75rem' }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <GithubIcon size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} />
                <input
                  type="text"
                  className="form-input"
                  placeholder="GitHub Username (e.g. torvalds, octocat)"
                  value={githubUser}
                  onChange={(e) => setGithubUser(e.target.value)}
                  required
                  style={{ paddingLeft: '2.8rem', borderRadius: '12px', fontSize: '0.92rem' }}
                />
              </div>
              <button
                type="submit"
                className="pinterest-btn"
                disabled={loading || !githubUser.trim()}
                style={{ borderRadius: '12px', padding: '0 1.5rem', fontSize: '0.92rem' }}
              >
                {loading ? 'Connecting...' : 'Connect GitConnect'}
              </button>
            </form>
          </div>

          {error && (
            <div style={{ marginTop: '1.25rem', padding: '0.75rem 1rem', borderRadius: '12px', background: 'rgba(239,68,68,0.12)', color: '#ef4444', fontSize: '0.85rem', fontWeight: 600 }}>
              {error}
            </div>
          )}

          {/* Features list */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginTop: '2rem', paddingTop: '1.5rem', borderTop: '1px solid var(--border)', textAlign: 'left' }}>
            <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
              <ShieldCheck size={18} color="#10b981" style={{ marginTop: '2px', flexShrink: 0 }} />
              <div>
                <p style={{ fontWeight: 700, fontSize: '0.85rem' }}>OAuth & Google</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>Secure authentication</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
              <RefreshCw size={18} color="#6366f1" style={{ marginTop: '2px', flexShrink: 0 }} />
              <div>
                <p style={{ fontWeight: 700, fontSize: '0.85rem' }}>Auto Sync</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>Real-time stars & commits</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
              <FolderKanban size={18} color="#8055F6" style={{ marginTop: '2px', flexShrink: 0 }} />
              <div>
                <p style={{ fontWeight: 700, fontSize: '0.85rem' }}>Study Projects</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>Linked with AI planner</p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* CONNECTED: Repositories Showcase */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

          <div className="glass-panel" style={{ padding: '1rem 1.5rem', borderRadius: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
              <img
                src={`https://github.com/${user.githubUsername}.png`}
                alt="GitHub Avatar"
                style={{ width: '42px', height: '42px', borderRadius: '50%', border: '2px solid #818cf8' }}
                onError={(e) => { e.target.src = 'https://api.dicebear.com/9.x/notionists/svg?seed=Github'; }}
              />
              <div>
                <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#fff' }}>
                  @{user.githubUsername}
                </span>
                <span style={{ fontSize: '0.78rem', color: '#10b981', marginLeft: '0.6rem', fontWeight: 700 }}>
                  ✓ GitConnect Active
                </span>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-3)', marginTop: '0.1rem' }}>
                  Showing {filteredRepos.length} of {repos.length} repositories
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.4rem', overflowX: 'auto' }}>
              {languages.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  className={`category-pill ${selectedLanguage === lang ? 'active' : ''}`}
                  onClick={() => setSelectedLanguage(lang)}
                  style={{ fontSize: '0.78rem', padding: '0.35rem 0.8rem' }}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>

          <div style={{ position: 'relative', maxWidth: '420px' }}>
            <Search size={16} style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} />
            <input
              type="text"
              className="form-input"
              placeholder="Search repositories by title or description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '2.6rem', borderRadius: '99px', fontSize: '0.85rem' }}
            />
          </div>

          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-3)' }}>
              <RefreshCw size={32} className="animate-spin" style={{ margin: '0 auto 0.75rem', color: 'var(--red)' }} />
              <p style={{ fontWeight: 600 }}>Fetching repositories from GitHub...</p>
            </div>
          ) : filteredRepos.length === 0 ? (
            <div className="glass-panel" style={{ padding: '3rem 2rem', textAlign: 'center', borderRadius: '20px' }}>
              <GitBranch size={40} color="var(--text-3)" style={{ margin: '0 auto 0.75rem', opacity: 0.5 }} />
              <h4 style={{ fontWeight: 800, fontSize: '1.05rem', fontFamily: "'Outfit', sans-serif" }}>No Repositories Found</h4>
              <p style={{ color: 'var(--text-3)', fontSize: '0.85rem', marginTop: '0.3rem' }}>
                Try clearing your search query or selecting a different language filter.
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.25rem' }}>
              {filteredRepos.map((repo) => (
                <div
                  key={repo.id}
                  className="glass-panel"
                  style={{
                    padding: '1.25rem',
                    borderRadius: '20px',
                    display: 'flex', flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '0.85rem',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#818cf8'; e.currentTarget.style.transform = 'translateY(-3px)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = ''; }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.4rem' }}>
                      <h4 style={{ fontSize: '1rem', fontWeight: 800, color: '#f8fafc', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '82%' }}>
                        {repo.name}
                      </h4>
                      <a
                        href={repo.html_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: 'var(--text-3)', padding: '2px', transition: 'color 0.15s' }}
                        onMouseEnter={(e) => e.currentTarget.style.color = '#fff'}
                        onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-3)'}
                        title="Open on GitHub"
                      >
                        <ExternalLink size={16} />
                      </a>
                    </div>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-2)', lineHeight: 1.55, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {repo.description || 'No description provided.'}
                    </p>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-3)', paddingTop: '0.6rem', borderTop: '1px solid var(--border)' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 700, color: '#818cf8' }}>
                      <Code2 size={13} /> {repo.language || 'Code'}
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', fontWeight: 700, color: '#f59e0b' }}>
                      <Star size={13} fill="#f59e0b" /> {repo.stargazers_count}
                    </span>
                    <span>
                      {new Date(repo.updated_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

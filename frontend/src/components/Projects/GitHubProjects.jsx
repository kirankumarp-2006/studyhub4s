import React, { useState, useEffect } from 'react';
import { useResearch } from '../../context/ResearchContext';
import { useAuth } from '../../context/AuthContext';
import {
  RefreshCw, ExternalLink, Star, Code2,
  Calendar, CheckCircle2, AlertCircle, LogOut, Search, Lock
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

export const GitHubProjects = () => {
  const { user, updateProfile, loginWithGoogle } = useAuth();
  const { showToast } = useResearch();

  const [githubUser, setGithubUser] = useState(user?.githubUsername || '');
  const [repos, setRepos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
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
      const res = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=30`);
      if (!res.ok) throw new Error('GitHub user or repositories not found.');
      const data = await res.json();
      setRepos(Array.isArray(data) ? data : []);
      showToast(`Fetched ${data.length} GitHub repositories! 🚀`, 'success');
    } catch (err) {
      setError(err.message || 'Failed to fetch GitHub repositories');
      showToast('Error fetching GitHub repos', 'error');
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
    showToast('GitHub disconnected.', 'info');
  };

  const filteredRepos = repos.filter(r =>
    r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (r.description && r.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (r.language && r.language.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="glass-panel" style={{ padding: '1.75rem', borderRadius: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '14px', background: '#24292e', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', border: '1px solid rgba(255,255,255,0.1)' }}>
            <GithubIcon size={22} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif" }}>
              GitHub Repositories Integration
            </h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-3)' }}>
              Sync your coding projects directly into StudyHub AI
            </p>
          </div>
        </div>

        {user?.githubUsername && (
          <div style={{ display: 'flex', gap: '0.6rem' }}>
            <button
              type="button"
              className="category-pill"
              onClick={() => fetchUserRepos(user.githubUsername)}
              disabled={loading}
              style={{ fontSize: '0.8rem', padding: '0.5rem 0.9rem' }}
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Sync Repos
            </button>
            <button
              type="button"
              onClick={handleDisconnect}
              style={{ padding: '0.5rem 0.9rem', borderRadius: '99px', border: '1px solid rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.1)', color: '#ef4444', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
            >
              Disconnect
            </button>
          </div>
        )}
      </div>

      {!user?.githubUsername ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxWidth: '520px', margin: '1rem 0' }}>
          <button
            type="button"
            onClick={loginWithGoogle}
            style={{
              width: '100%',
              padding: '0.75rem 1.25rem',
              borderRadius: '12px',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              background: '#ffffff',
              color: '#1f2937',
              fontWeight: 700,
              fontSize: '0.88rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.65rem',
              boxShadow: '0 4px 14px rgba(0,0,0,0.15)',
            }}
          >
            <GoogleIcon size={18} />
            <span>Continue with Google</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--text-3)', fontSize: '0.73rem', fontWeight: 700 }}>
            <div style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
            <span>OR CONNECT WITH GITHUB USERNAME</span>
            <div style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
          </div>

          <form onSubmit={handleConnect} style={{ display: 'flex', gap: '0.75rem' }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <GithubIcon size={16} style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} />
              <input
                type="text"
                className="form-input"
                placeholder="Enter your GitHub Username (e.g. torvalds)"
                value={githubUser}
                onChange={(e) => setGithubUser(e.target.value)}
                required
                style={{ paddingLeft: '2.6rem', borderRadius: '12px' }}
              />
            </div>
            <button type="submit" className="pinterest-btn" style={{ borderRadius: '12px', padding: '0 1.25rem' }} disabled={loading}>
              {loading ? 'Connecting...' : 'Connect GitHub'}
            </button>
          </form>
        </div>
      ) : (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', gap: '1rem', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: 1, maxWidth: '360px' }}>
              <Search size={15} style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} />
              <input
                type="text"
                className="form-input"
                placeholder="Search repositories by name, language..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ paddingLeft: '2.5rem', borderRadius: '99px', fontSize: '0.83rem' }}
              />
            </div>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-3)', fontWeight: 600 }}>
              Connected as <strong style={{ color: '#fff' }}>@{user.githubUsername}</strong> ({filteredRepos.length} repos)
            </span>
          </div>

          {error && (
            <div style={{ padding: '0.75rem 1rem', borderRadius: '12px', background: 'rgba(239,68,68,0.1)', color: '#ef4444', fontSize: '0.84rem', marginBottom: '1rem' }}>
              {error}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
            {filteredRepos.map((repo) => (
              <div
                key={repo.id}
                style={{
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border)',
                  borderRadius: '16px',
                  padding: '1.1rem',
                  display: 'flex', flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#6366f1'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = ''; }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: '#f8fafc', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {repo.name}
                    </h4>
                    <a
                      href={repo.html_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: 'var(--text-3)', padding: '2px' }}
                      title="Open in GitHub"
                    >
                      <ExternalLink size={16} />
                    </a>
                  </div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-2)', marginTop: '0.3rem', lineHeight: 1.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {repo.description || 'No description provided.'}
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-3)', paddingTop: '0.5rem', borderTop: '1px solid var(--border)' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 700, color: '#818cf8' }}>
                    <Code2 size={13} /> {repo.language || 'Code'}
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                    <Star size={13} color="#f59e0b" fill="#f59e0b" /> {repo.stargazers_count}
                  </span>
                  <span>
                    Updated {new Date(repo.updated_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

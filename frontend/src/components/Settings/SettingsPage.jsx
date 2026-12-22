import React, { useState, useEffect } from 'react';
import { useResearch } from '../../context/ResearchContext';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { ModalPortal } from '../Common/ModalPortal';
import {
  Lock, KeyRound, ShieldCheck, Bell, Eye, Sun, Moon,
  Link2, Trash2, LogOut, CheckCircle2, AlertCircle, Sparkles, Database
} from 'lucide-react';

export const SettingsPage = () => {
  const { theme, toggleTheme, showToast } = useResearch();
  const { user, changePassword, logout, updateProfile } = useAuth();
  const navigate = useNavigate();

  // Password change state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState({ type: '', text: '' });

  const prefsKey = `studyhub_prefs_${user?.id || 'anon'}`;
  const loadSavedPrefs = () => {
    try {
      return JSON.parse(localStorage.getItem(prefsKey) || '{}');
    } catch {
      return {};
    }
  };

  // Settings toggles state (persisted per user in localStorage)
  const [inAppReminders, setInAppReminders] = useState(() => loadSavedPrefs().inAppReminders !== false);
  const [studyTaskAlerts, setStudyTaskAlerts] = useState(() => loadSavedPrefs().studyTaskAlerts !== false);
  const [emailDigests, setEmailDigests] = useState(() => Boolean(loadSavedPrefs().emailDigests));
  const [privateProfile, setPrivateProfile] = useState(user?.isProfileDiscoverable === false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  useEffect(() => {
    setPrivateProfile(user?.isProfileDiscoverable === false);
  }, [user?.isProfileDiscoverable]);

  const savePref = (key, value) => {
    const next = { ...loadSavedPrefs(), [key]: value };
    localStorage.setItem(prefsKey, JSON.stringify(next));
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwdFeedback({ type: '', text: '' });

    if (newPassword.length < 6) {
      setPwdFeedback({ type: 'error', text: 'Password must be at least 6 characters long.' });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPwdFeedback({ type: 'error', text: 'New Password and Confirm Password do not match.' });
      return;
    }

    setPwdLoading(true);
    const res = await changePassword(newPassword);
    setPwdLoading(false);

    if (res?.error) {
      setPwdFeedback({ type: 'error', text: res.error });
    } else {
      setPwdFeedback({ type: 'success', text: '✅ Password changed successfully!' });
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password changed successfully!', 'success');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const handleDeleteAccount = () => {
    setShowDeleteModal(false);
    showToast('To permanently delete your auth account, contact your Supabase project admin or remove the user from Authentication.', 'info');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '850px' }}>

      {/* ── 1. CHANGE PASSWORD (Moved from Profile) ── */}
      <div className="glass-panel" style={{ padding: '2rem', borderRadius: '24px' }}>
        <h3 style={{ fontSize: '1.2rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <KeyRound size={20} color="var(--red)" /> Change Password
        </h3>
        <p style={{ fontSize: '0.84rem', color: 'var(--text-3)', marginBottom: '1.25rem' }}>
          Update your account password securely.
        </p>

        {pwdFeedback.text && (
          <div style={{
            padding: '0.75rem 1rem', borderRadius: '12px', marginBottom: '1.25rem',
            fontSize: '0.85rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem',
            background: pwdFeedback.type === 'success' ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
            color: pwdFeedback.type === 'success' ? '#10b981' : '#ef4444',
            border: `1px solid ${pwdFeedback.type === 'success' ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`
          }}>
            {pwdFeedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{pwdFeedback.text}</span>
          </div>
        )}

        <form onSubmit={handlePasswordChange} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxWidth: '480px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">New Password *</label>
            <input
              type="password"
              className="form-input"
              placeholder="Enter new password (min. 6 characters)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Confirm New Password *</label>
            <input
              type="password"
              className="form-input"
              placeholder="Re-enter new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="pinterest-btn"
            style={{ width: 'fit-content', padding: '0.65rem 1.5rem', borderRadius: '12px', marginTop: '0.4rem' }}
            disabled={pwdLoading}
          >
            <Lock size={17} />
            <span>{pwdLoading ? 'Updating Password...' : 'Update Password'}</span>
          </button>
        </form>
      </div>

      {/* ── 2. ACCOUNT SECURITY STATUS ── */}
      <div className="glass-panel" style={{ padding: '2rem', borderRadius: '24px' }}>
        <h3 style={{ fontSize: '1.2rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <ShieldCheck size={20} color="#6366f1" /> Account Security & Status
        </h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', fontSize: '0.88rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.75rem 0', borderBottom: '1px solid var(--border)' }}>
            <span style={{ color: 'var(--text-3)' }}>Authentication Provider</span>
            <span style={{ fontWeight: 700, color: '#10b981', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <CheckCircle2 size={16} /> Supabase Auth / JWT Active
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.75rem 0', borderBottom: '1px solid var(--border)' }}>
            <span style={{ color: 'var(--text-3)' }}>Data Isolation & Privacy</span>
            <span style={{ fontWeight: 700, color: '#10b981', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <CheckCircle2 size={16} /> Strictly Isolated per User
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.75rem 0' }}>
            <span style={{ color: 'var(--text-3)' }}>Logged in as</span>
            <span style={{ fontWeight: 700 }}>{user?.email}</span>
          </div>
        </div>
      </div>

      {/* ── 3. NOTIFICATION PREFERENCES ── */}
      <div className="glass-panel" style={{ padding: '2rem', borderRadius: '24px' }}>
        <h3 style={{ fontSize: '1.2rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Bell size={20} color="#f59e0b" /> Notification Preferences
        </h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <p style={{ fontWeight: 700, fontSize: '0.9rem' }}>In-App Note Reminders</p>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-3)' }}>Receive alerts when scheduled note reminders trigger</p>
            </div>
            <input
              type="checkbox"
              checked={inAppReminders}
              onChange={(e) => { setInAppReminders(e.target.checked); savePref('inAppReminders', e.target.checked); showToast(`In-app reminders ${e.target.checked ? 'enabled' : 'disabled'}`, 'info'); }}
              style={{ width: '20px', height: '20px', accentColor: 'var(--red)', cursor: 'pointer' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <p style={{ fontWeight: 700, fontSize: '0.9rem' }}>Study Plan Task Alerts</p>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-3)' }}>Notify for upcoming exam revision tasks and buffer days</p>
            </div>
            <input
              type="checkbox"
              checked={studyTaskAlerts}
              onChange={(e) => { setStudyTaskAlerts(e.target.checked); savePref('studyTaskAlerts', e.target.checked); showToast(`Study task alerts ${e.target.checked ? 'enabled' : 'disabled'}`, 'info'); }}
              style={{ width: '20px', height: '20px', accentColor: 'var(--red)', cursor: 'pointer' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <p style={{ fontWeight: 700, fontSize: '0.9rem' }}>Weekly Study Summary Digest</p>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-3)' }}>Receive weekly progress recap emails</p>
            </div>
            <input
              type="checkbox"
              checked={emailDigests}
              onChange={(e) => { setEmailDigests(e.target.checked); savePref('emailDigests', e.target.checked); showToast(`Email digests ${e.target.checked ? 'enabled' : 'disabled'}`, 'info'); }}
              style={{ width: '20px', height: '20px', accentColor: 'var(--red)', cursor: 'pointer' }}
            />
          </div>
        </div>
      </div>

      {/* ── 4. PRIVACY SETTINGS ── */}
      <div className="glass-panel" style={{ padding: '2rem', borderRadius: '24px' }}>
        <h3 style={{ fontSize: '1.2rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Eye size={20} color="#10b981" /> Privacy Settings
        </h3>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <p style={{ fontWeight: 700, fontSize: '0.9rem' }}>Hide Profile from Student Discovery</p>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-3)' }}>When enabled, other students cannot find your profile in Friends search. Your private files are always protected by RLS.</p>
          </div>
          <input
            type="checkbox"
            checked={privateProfile}
            onChange={async (e) => {
              const hidden = e.target.checked;
              const res = await updateProfile({ isProfileDiscoverable: !hidden });
              if (res?.profileSaved) {
                setPrivateProfile(hidden);
                showToast(hidden ? 'Profile hidden from student discovery.' : 'Profile visible in student discovery.', 'info');
              } else {
                showToast(res?.error || 'Could not update privacy setting.', 'error');
              }
            }}
            style={{ width: '20px', height: '20px', accentColor: '#10b981', cursor: 'pointer' }}
          />
        </div>
      </div>

      {/* ── 5. THEME & APPEARANCE ── */}
      <div className="glass-panel" style={{ padding: '2rem', borderRadius: '24px' }}>
        <h3 style={{ fontSize: '1.2rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {theme === 'dark' ? <Sun size={20} color="#f59e0b" /> : <Moon size={20} color="#6366f1" />}
          Theme & Appearance
        </h3>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <p style={{ fontWeight: 700, fontSize: '0.92rem' }}>
              {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
            </p>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-3)' }}>
              Currently using {theme} theme
            </p>
          </div>
          <button
            onClick={toggleTheme}
            className="pinterest-btn"
            style={{ padding: '0.6rem 1.4rem', borderRadius: '99px' }}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            <span>Switch to {theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>
        </div>
      </div>

      {/* ── 6. CONNECTED ACCOUNTS ── */}
      <div className="glass-panel" style={{ padding: '2rem', borderRadius: '24px' }}>
        <h3 style={{ fontSize: '1.2rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Link2 size={20} color="#818cf8" /> Connected Accounts
        </h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Google */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem', borderRadius: '14px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="18" height="18" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                </svg>
              </div>
              <div>
                <p style={{ fontWeight: 700, fontSize: '0.9rem' }}>Google Account</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>
                  {user?.provider === 'google' ? 'Signed in via Google OAuth' : 'Signed in with Email & Password'}
                </p>
              </div>
            </div>
            <span style={{ fontSize: '0.78rem', color: user?.provider === 'google' ? '#10b981' : 'var(--text-3)', fontWeight: 700 }}>
              {user?.provider === 'google' ? '✓ Connected' : 'Not linked'}
            </span>
          </div>

          {/* GitHub / GitConnect */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem', borderRadius: '14px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#24292e', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
                </svg>
              </div>
              <div>
                <p style={{ fontWeight: 700, fontSize: '0.9rem' }}>GitConnect (GitHub)</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>
                  {user?.githubUsername ? `@${user.githubUsername}` : 'Not connected'}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="category-pill"
              onClick={() => navigate('/gitconnect')}
              style={{ fontSize: '0.78rem' }}
            >
              {user?.githubUsername ? 'Manage GitConnect' : 'Connect GitHub'}
            </button>
          </div>
        </div>
      </div>

      {/* ── 7. DELETE ACCOUNT & LOGOUT ── */}
      <div className="glass-panel" style={{ padding: '2rem', borderRadius: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h4 style={{ fontWeight: 800, fontSize: '1rem', color: '#ef4444', fontFamily: "'Outfit', sans-serif" }}>
            Account Management & Logout
          </h4>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-3)', marginTop: '0.2rem' }}>
            Log out of your session or permanently remove account data.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button
            type="button"
            onClick={handleLogout}
            style={{ padding: '0.65rem 1.25rem', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.15)', background: 'rgba(255,255,255,0.05)', color: '#fff', fontSize: '0.85rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <LogOut size={16} /> Log Out
          </button>

          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            style={{ padding: '0.65rem 1.25rem', borderRadius: '12px', border: '1px solid rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.15)', color: '#ef4444', fontSize: '0.85rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <Trash2 size={16} /> Delete Account
          </button>
        </div>
      </div>

      {/* Delete Account Modal Confirmation */}
      {showDeleteModal && (
        <ModalPortal>
        <div className="modal-backdrop" style={{ zIndex: 9999 }} onClick={() => setShowDeleteModal(false)}>
          <div className="modal-content" style={{ maxWidth: '440px', borderRadius: '24px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header" style={{ borderBottom: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '12px', background: 'rgba(239,68,68,0.15)', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <AlertCircle size={22} />
                </div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800 }}>Confirm Delete Account</h3>
              </div>
            </div>
            <div className="modal-body" style={{ padding: '1.25rem 0' }}>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-2)', lineHeight: 1.6 }}>
                Are you sure you want to delete your account? This action cannot be undone and will erase your isolated profile settings.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                style={{ padding: '0.65rem 1.2rem', borderRadius: '12px', border: '1px solid var(--border)', background: 'transparent', color: 'var(--text-2)', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                style={{ padding: '0.65rem 1.2rem', borderRadius: '12px', border: 'none', background: '#ef4444', color: '#fff', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer' }}
              >
                Yes, Delete Account
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

    </div>
  );
};

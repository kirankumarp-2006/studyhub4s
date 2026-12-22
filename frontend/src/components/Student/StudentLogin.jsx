import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  GraduationCap, LogIn, UserPlus, Lock, Mail,
  Phone, CheckCircle, Eye, EyeOff, User,
  Sparkles, Shield, Zap, Brain, X, KeyRound, Globe
} from 'lucide-react';

const GENDER_OPTIONS = ['Male', 'Female', 'Other'];

const FEATURES = [
  { icon: Brain, color: '#8055F6', title: 'AI Study Assistant', desc: 'AI Study Assistant generates study plans, summaries, and flashcards' },
  { icon: Zap, color: '#6366f1', title: 'Smart Progress Tracking', desc: 'Track your daily goals, milestones, and upcoming exams' },
  { icon: Shield, color: '#10b981', title: 'Private & Isolated', desc: 'Your data, projects, and study history are isolated per user' },
];

export const StudentLogin = () => {
  const { login, loginWithGoogle, register, changePassword } = useAuth();
  const navigate = useNavigate();

  const [view, setView] = useState('login');
  const [errorMsg, setErrorMsg] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Modals
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showChangePwd, setShowChangePwd] = useState(false);
  const [newPwd, setNewPwd] = useState('');
  const [confirmNewPwd, setConfirmNewPwd] = useState('');
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [pwdMsg, setPwdMsg] = useState({ type: '', text: '' });

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);

  // Register minimal fields
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState('Male');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  const switchView = (v) => { setView(v); setErrorMsg(''); setErrorCode(''); };

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setErrorCode('');
    setIsLoading(true);
    const result = await login(loginEmail.trim().toLowerCase(), loginPassword);
    setIsLoading(false);
    if (result?.error) { setErrorMsg(result.error); }
    else { navigate('/dashboard', { replace: true }); }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setErrorCode('');
    setIsLoading(true);
    const result = await loginWithGoogle();
    setIsLoading(false);
    if (result?.error) { setErrorMsg(result.error); }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setErrorCode('');
    const phoneRegex = /^[6-9]\d{9}$/;
    if (!phoneRegex.test(phone.replace(/\s/g, ''))) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (regPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please re-enter.');
      return;
    }
    if (regPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    setIsLoading(true);
    const normalizedEmail = regEmail.trim().toLowerCase();
    const result = await register({
      name: fullName,
      email: normalizedEmail,
      phone,
      gender,
      password: regPassword,
    });
    setIsLoading(false);

    if (result?.error) {
      setErrorMsg(result.error);
      setErrorCode(result.code || '');
      if (result.code === 'EMAIL_EXISTS') {
        setLoginEmail(normalizedEmail);
      }
    } else {
      setFullName(''); setRegEmail(''); setPhone(''); setGender('Male');
      setRegPassword(''); setConfirmPassword('');
      setShowSuccessModal(true);
    }
  };

  const handleChangePwd = async (e) => {
    e.preventDefault();
    setPwdMsg({ type: '', text: '' });
    if (newPwd.length < 6) { setPwdMsg({ type: 'error', text: 'Password must be at least 6 characters.' }); return; }
    if (newPwd !== confirmNewPwd) { setPwdMsg({ type: 'error', text: 'Passwords do not match.' }); return; }
    const result = await changePassword?.(newPwd);
    if (result?.error) { setPwdMsg({ type: 'error', text: result.error }); }
    else { setPwdMsg({ type: 'success', text: '✅ Password changed successfully!' }); setNewPwd(''); setConfirmNewPwd(''); setTimeout(() => setShowChangePwd(false), 1800); }
  };

  const passwordsMatch = confirmPassword !== '' && regPassword === confirmPassword;

  return (
    <div className="auth-page" style={{ minHeight: '100vh' }}>

      {/* ── Registration Success Modal ── */}
      {showSuccessModal && (
        <div className="modal-backdrop" style={{ zIndex: 10000 }} onClick={() => { setShowSuccessModal(false); setView('login'); }}>
          <div
            className="modal-content"
            style={{ maxWidth: '420px', padding: '2.5rem 2rem', textAlign: 'center', borderRadius: '24px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'rgba(16,185,129,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem' }}>
              <CheckCircle size={36} color="#10b981" />
            </div>
            <h3 style={{ fontSize: '1.3rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginBottom: '0.6rem' }}>Account Created! 🎉</h3>
            <p style={{ color: 'var(--text-2)', fontSize: '0.9rem', lineHeight: 1.6, marginBottom: '1.75rem' }}>
              Your account has been created successfully.<br />Please log in using your email and password.
            </p>
            <button
              type="button"
              className="pinterest-btn"
              style={{ width: '100%', justifyContent: 'center', padding: '0.85rem', borderRadius: '12px', fontSize: '0.95rem' }}
              onClick={() => { setShowSuccessModal(false); setView('login'); }}
            >
              <LogIn size={17} /> Go to Login
            </button>
          </div>
        </div>
      )}

      {/* ── Change Password Modal ── */}
      {showChangePwd && (
        <div className="modal-backdrop" style={{ zIndex: 10000 }} onClick={() => setShowChangePwd(false)}>
          <div className="modal-content" style={{ maxWidth: '420px', borderRadius: '24px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <KeyRound size={20} color="var(--red)" /> Change Password
              </h3>
              <button className="close-btn" onClick={() => setShowChangePwd(false)}><X size={20} /></button>
            </div>
            <form className="modal-body" onSubmit={handleChangePwd} style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
              <PasswordField id="new-pwd" label="New Password" placeholder="Min. 6 characters" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} show={showNewPwd} onToggle={() => setShowNewPwd(!showNewPwd)} autoComplete="new-password" />
              <PasswordField id="confirm-new-pwd" label="Confirm New Password" placeholder="Re-enter new password" value={confirmNewPwd} onChange={(e) => setConfirmNewPwd(e.target.value)} show={showNewPwd} onToggle={() => setShowNewPwd(!showNewPwd)} autoComplete="new-password" />
              {pwdMsg.text && (
                <div style={{ padding: '0.65rem 0.9rem', borderRadius: '10px', marginBottom: '1rem', fontSize: '0.84rem', fontWeight: 600, background: pwdMsg.type === 'success' ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)', color: pwdMsg.type === 'success' ? '#10b981' : '#ef4444', border: `1px solid ${pwdMsg.type === 'success' ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}` }}>
                  {pwdMsg.text}
                </div>
              )}
              <button type="submit" className="pinterest-btn" style={{ width: '100%', justifyContent: 'center', padding: '0.85rem', borderRadius: '12px' }}>
                <Lock size={17} /> Update Password
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── Left Panel ─── */}
      <div className="auth-left">
        <div style={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: '440px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', marginBottom: '3.5rem' }}>
            <div style={{ width: '52px', height: '52px', borderRadius: '16px', background: 'var(--red)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 24px rgba(128, 85, 246,0.4)' }}>
              <GraduationCap size={28} color="#fff" />
            </div>
            <div>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 900, fontFamily: "'Outfit', sans-serif", color: '#f8fafc', letterSpacing: '-0.5px' }}>
                Study<span style={{ color: '#25C8F5' }}>Hub</span> AI
              </h2>
              <p style={{ fontSize: '0.75rem', color: 'rgba(148,163,184,0.8)', fontWeight: 500 }}>AI Self-Study & Research Portal</p>
            </div>
          </div>

          <div style={{ marginBottom: '3rem' }}>
            <h1 style={{ fontSize: '2.6rem', fontWeight: 900, fontFamily: "'Outfit', sans-serif", lineHeight: 1.15, color: '#f8fafc', marginBottom: '1rem' }}>
              Smarter study,<br />
              <span style={{ background: 'linear-gradient(135deg, #8055F6 0%, #25C8F5 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                better results.
              </span>
            </h1>
            <p style={{ fontSize: '1rem', color: '#94a3b8', lineHeight: 1.7 }}>
              Personalized AI study plans, project GitHub integration, and smart educational assistance.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
            {FEATURES.map(({ icon: Icon, color, title, desc }) => (
              <div key={title} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.9rem' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: `${color}20`, border: `1px solid ${color}40`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: '2px' }}>
                  <Icon size={18} color={color} />
                </div>
                <div>
                  <p style={{ fontWeight: 700, fontSize: '0.9rem', color: '#f8fafc', marginBottom: '0.15rem' }}>{title}</p>
                  <p style={{ fontSize: '0.8rem', color: '#64748b', lineHeight: 1.5 }}>{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Right Panel ─── */}
      <div className="auth-right">
        <div style={{ width: '100%', maxWidth: '440px' }}>

          <div style={{ marginBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '1.75rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginBottom: '0.3rem' }}>
              {view === 'login' ? 'Welcome back 👋' : 'Create account'}
            </h2>
            <p style={{ color: 'var(--text-2)', fontSize: '0.88rem' }}>
              {view === 'login'
                ? 'Enter your credentials to access your dashboard'
                : 'Minimal details to register your student profile'}
            </p>
          </div>

          {/* Google Sign-in Button */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={isLoading}
            style={{
              width: '100%', padding: '0.75rem', borderRadius: '12px',
              border: '1.5px solid var(--border-bright)', background: 'rgba(255,255,255,0.04)',
              color: '#f8fafc', fontWeight: 700, fontSize: '0.9rem',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.6rem',
              cursor: isLoading ? 'not-allowed' : 'pointer',
              opacity: isLoading ? 0.7 : 1,
              marginBottom: '1.25rem', transition: 'all 0.18s'
            }}
            onMouseEnter={(e) => { if (!isLoading) { e.currentTarget.style.borderColor = '#8055F6'; e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; } }}
            onMouseLeave={(e) => { if (!isLoading) { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)'; e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; } }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
            </svg>
            {isLoading ? 'Connecting to Google...' : 'Continue with Google'}
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginBottom: '1.25rem' }}>
            <div style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
            <span style={{ fontSize: '0.75rem', color: 'var(--text-3)', fontWeight: 600 }}>OR EMAIL</span>
            <div style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
          </div>

          {/* Tab switcher */}
          <div style={{ display: 'flex', background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border)', borderRadius: '14px', padding: '4px', marginBottom: '1.5rem', gap: '4px' }}>
            {['login', 'register'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => switchView(tab)}
                style={{
                  flex: 1, padding: '0.6rem', borderRadius: '10px', border: 'none',
                  fontWeight: 700, fontSize: '0.87rem', cursor: 'pointer',
                  transition: 'all 0.2s var(--ease)', fontFamily: 'inherit',
                  background: view === tab ? 'var(--red)' : 'transparent',
                  color: view === tab ? '#fff' : 'var(--text-2)',
                  boxShadow: view === tab ? '0 4px 14px rgba(128, 85, 246,0.3)' : 'none',
                }}
              >
                {tab === 'login' ? 'Log In' : 'Register'}
              </button>
            ))}
          </div>

          {/* Error message */}
          {errorMsg && (
            <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '12px', padding: '0.75rem 1rem', marginBottom: '1rem', fontSize: '0.84rem', color: '#ef4444', fontWeight: 600, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <span>{errorMsg}</span>
              {errorCode === 'EMAIL_EXISTS' && view === 'register' && (
                <button
                  type="button"
                  onClick={() => switchView('login')}
                  style={{
                    alignSelf: 'flex-start',
                    background: 'rgba(239,68,68,0.18)',
                    border: '1px solid rgba(239,68,68,0.45)',
                    color: '#fff',
                    borderRadius: '8px',
                    padding: '0.32rem 0.75rem',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Log In Instead
                </button>
              )}
            </div>
          )}

          {/* ── LOGIN FORM ── */}
          {view === 'login' && (
            <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
              <InputField
                id="login-email" label="Email Address" type="email" icon={<Mail size={16} />}
                placeholder="you@gmail.com" value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)} required autoComplete="email"
              />
              <PasswordField
                id="login-password" label="Password"
                placeholder="Enter your password" value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                show={showLoginPass} onToggle={() => setShowLoginPass(!showLoginPass)}
                autoComplete="current-password"
              />
              <button
                id="login-submit" type="submit" className="pinterest-btn"
                style={{ width: '100%', justifyContent: 'center', padding: '0.9rem', fontSize: '0.95rem', borderRadius: '12px', marginTop: '0.5rem' }}
                disabled={isLoading}
              >
                <LogIn size={18} />
                {isLoading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          )}

          {/* ── REGISTER FORM (Minimal: Name, Email, Phone, Gender, Password) ── */}
          {view === 'register' && (
            <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
              <InputField
                id="reg-fullname" label="Student Name" type="text" icon={<User size={16} />}
                placeholder="Your full name" value={fullName}
                onChange={(e) => setFullName(e.target.value)} required
              />
              <InputField
                id="reg-email" label="Email Address" type="email" icon={<Mail size={16} />}
                placeholder="you@gmail.com" value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)} required autoComplete="email"
              />
              <InputField
                id="reg-phone" label="Phone Number" type="tel" icon={<Phone size={16} />}
                placeholder="10-digit mobile number" value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                required
              />

              {/* Gender Selection */}
              <div className="form-group">
                <label className="form-label">Gender</label>
                <div style={{ display: 'flex', gap: '0.6rem' }}>
                  {GENDER_OPTIONS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGender(g)}
                      style={{
                        flex: 1, padding: '0.65rem', borderRadius: '10px',
                        border: gender === g ? '1.5px solid #8055F6' : '1.5px solid var(--border-bright)',
                        background: gender === g ? 'rgba(128, 85, 246,0.12)' : 'rgba(255,255,255,0.04)',
                        color: gender === g ? '#fff' : 'var(--text-2)',
                        fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer',
                        transition: 'all 0.15s'
                      }}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <PasswordField
                id="reg-password" label="Password"
                placeholder="Min. 6 characters" value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                show={showRegPass} onToggle={() => setShowRegPass(!showRegPass)}
                autoComplete="new-password"
              />
              <div>
                <PasswordField
                  id="reg-confirm" label="Confirm Password"
                  placeholder="Re-enter your password" value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  show={showConfirmPass} onToggle={() => setShowConfirmPass(!showConfirmPass)}
                  autoComplete="new-password"
                />
                {confirmPassword && (
                  <p style={{ fontSize: '0.76rem', marginTop: '-0.7rem', marginBottom: '0.9rem', fontWeight: 600, color: passwordsMatch ? '#10b981' : '#ef4444' }}>
                    {passwordsMatch ? '✓ Passwords match' : '✗ Passwords do not match'}
                  </p>
                )}
              </div>

              <button
                id="register-submit" type="submit" className="pinterest-btn"
                style={{ width: '100%', justifyContent: 'center', padding: '0.9rem', fontSize: '0.95rem', borderRadius: '12px', marginTop: '0.25rem' }}
                disabled={isLoading}
              >
                <UserPlus size={18} />
                {isLoading ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>
          )}

          <div style={{ textAlign: 'center', marginTop: '1.5rem' }}>
            <span style={{ color: 'var(--text-3)', fontSize: '0.86rem' }}>
              {view === 'login' ? "Don't have an account? " : 'Already registered? '}
            </span>
            <button
              type="button"
              onClick={() => switchView(view === 'login' ? 'register' : 'login')}
              style={{ background: 'none', border: 'none', color: '#8055F6', fontSize: '0.86rem', fontWeight: 700, cursor: 'pointer', padding: 0 }}
            >
              {view === 'login' ? 'Register for free' : 'Log in here'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const InputField = ({ id, label, type, icon, placeholder, value, onChange, required, autoComplete }) => (
  <div className="form-group">
    <label className="form-label" htmlFor={id}>{label}</label>
    <div style={{ position: 'relative' }}>
      <div style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)', pointerEvents: 'none' }}>
        {icon}
      </div>
      <input
        id={id} type={type} placeholder={placeholder}
        value={value} onChange={onChange}
        required={required} autoComplete={autoComplete}
        className="form-input"
        style={{ paddingLeft: '2.6rem', borderRadius: '12px', background: 'rgba(255,255,255,0.05)', border: '1.5px solid rgba(255,255,255,0.1)', color: 'var(--text-1)' }}
      />
    </div>
  </div>
);

const PasswordField = ({ id, label, placeholder, value, onChange, show, onToggle, autoComplete }) => (
  <div className="form-group">
    <label className="form-label" htmlFor={id}>{label}</label>
    <div style={{ position: 'relative' }}>
      <div style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)', pointerEvents: 'none' }}>
        <Lock size={16} />
      </div>
      <input
        id={id} type={show ? 'text' : 'password'}
        placeholder={placeholder} value={value} onChange={onChange}
        required autoComplete={autoComplete}
        className="form-input"
        style={{ paddingLeft: '2.6rem', paddingRight: '3rem', borderRadius: '12px', background: 'rgba(255,255,255,0.05)', border: '1.5px solid rgba(255,255,255,0.1)', color: 'var(--text-1)' }}
      />
      <button
        type="button" onClick={onToggle}
        style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: '44px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        tabIndex={-1}
      >
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  </div>
);

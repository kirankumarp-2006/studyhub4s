import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  GraduationCap, Sparkles, BookOpen, Search, Edit3, Image as ImageIcon,
  Code2, ShieldCheck, CheckCircle2, ArrowRight, Zap, Layers, Globe, Star, LogIn, UserCheck
} from 'lucide-react';

export const AboutPage = () => {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();

  const features = [
    {
      title: 'AI Exam Study Planner',
      desc: 'Calculates personalized daily study targets, revision intervals, and buffer days tailored to your exams and ongoing commitments.',
      icon: BookOpen,
      color: '#8055F6'
    },
    {
      title: 'AI Academic Research Engine',
      desc: 'Conduct literature synthesis, search research papers, format IEEE/APA/BibTeX citations, and bookmark key academic takeaways.',
      icon: Search,
      color: '#6366f1'
    },
    {
      title: 'Smart Notes & Reminders',
      desc: 'Google Keep inspired lightweight notes with 7 color palettes, category tags, pin/archive, and scheduled alert notifications.',
      icon: Edit3,
      color: '#f59e0b'
    },
    {
      title: 'Study Gallery & Diagram OCR',
      desc: 'Analyze whiteboard photos, handwritten class notes, and architecture diagrams with instant AI text extraction and explanations.',
      icon: ImageIcon,
      color: '#10b981'
    },
    {
      title: 'GitConnect (GitHub Repositories)',
      desc: 'Sync public GitHub coding projects seamlessly using Google OAuth or username lookup without sharing private passwords.',
      icon: Code2,
      color: '#a855f7'
    },
    {
      title: 'Global Educational AI Assistant',
      desc: 'Draggable 24/7 floating AI tutor specialized in Programming, Math, Data Structures, Engineering, and PDF Q&A.',
      icon: Sparkles,
      color: '#25C8F5'
    }
  ];

  const stats = [
    { value: '100%', label: 'User Data Isolation', sub: 'Supabase JWT Secured' },
    { value: '10x', label: 'Faster Literature Review', sub: 'AI Paper Synthesis' },
    { value: '24/7', label: 'Educational Assistance', sub: 'Global AI Tutor' },
    { value: '0', label: 'Passwords Stored', sub: 'OAuth & Public APIs' }
  ];

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-0)', color: 'var(--text-1)', fontFamily: "'Inter', sans-serif" }}>

      {/* ── PUBLIC STANDALONE TOP NAVIGATION BAR ── */}
      <nav
        style={{
          position: 'sticky', top: 0, zIndex: 9999,
          background: 'rgba(8, 11, 18, 0.85)', backdropFilter: 'blur(20px)',
          borderBottom: '1px solid var(--border)',
          padding: '1rem 2rem'
        }}
      >
        <div style={{ maxWidth: '1280px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          
          {/* Logo */}
          <div
            onClick={() => navigate('/')}
            style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}
          >
            <div className="brand-icon" style={{ background: 'var(--red)' }}>
              <GraduationCap size={22} />
            </div>
            <div>
              <h1 style={{ fontSize: '1.25rem', fontWeight: 900, lineHeight: 1 }}>
                Study<span className="gradient-text">Hub</span> AI
              </h1>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-2)', fontWeight: 600 }}>
                Academic Research Platform
              </span>
            </div>
          </div>

          {/* Public Nav Links */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.75rem', fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-2)' }}>
            <a href="#features" style={{ color: 'inherit', textDecoration: 'none', transition: 'color 0.2s' }} onMouseEnter={e => e.target.style.color = '#fff'} onMouseLeave={e => e.target.style.color = 'inherit'}>Features</a>
            <a href="#security" style={{ color: 'inherit', textDecoration: 'none', transition: 'color 0.2s' }} onMouseEnter={e => e.target.style.color = '#fff'} onMouseLeave={e => e.target.style.color = 'inherit'}>Security</a>
            <a href="#stats" style={{ color: 'inherit', textDecoration: 'none', transition: 'color 0.2s' }} onMouseEnter={e => e.target.style.color = '#fff'} onMouseLeave={e => e.target.style.color = 'inherit'}>Metrics</a>

            {isAuthenticated ? (
              <button
                type="button"
                className="pinterest-btn"
                onClick={() => navigate('/dashboard')}
                style={{ padding: '0.55rem 1.3rem', borderRadius: '99px', fontSize: '0.85rem' }}
              >
                <UserCheck size={16} /> Go to Dashboard
              </button>
            ) : (
              <button
                type="button"
                className="pinterest-btn"
                onClick={() => navigate('/login')}
                style={{ padding: '0.55rem 1.4rem', borderRadius: '99px', fontSize: '0.88rem' }}
              >
                <LogIn size={16} /> Student Login
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* ── MAIN CONTENT CONTAINER ── */}
      <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '2.5rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '3.5rem' }}>

        {/* ── HERO SECTION ── */}
        <div
          className="glass-panel"
          style={{
            padding: '4rem 2rem', borderRadius: '32px',
            background: 'linear-gradient(135deg, rgba(128, 85, 246,0.15) 0%, rgba(99,102,241,0.15) 100%)',
            border: '1px solid rgba(128, 85, 246,0.25)',
            display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center',
            gap: '1.25rem', position: 'relative', overflow: 'hidden'
          }}
        >
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.4rem 1.1rem', borderRadius: '99px', background: 'rgba(128, 85, 246,0.15)', border: '1px solid rgba(128, 85, 246,0.3)', color: '#25C8F5', fontSize: '0.82rem', fontWeight: 800 }}>
            <Sparkles size={16} /> Next-Generation AI Academic Platform
          </div>

          <h1 style={{ fontSize: '3rem', fontWeight: 900, fontFamily: "'Outfit', sans-serif", lineHeight: 1.15, maxWidth: '840px' }}>
            Empowering Students & Researchers with <span className="gradient-text">Structured AI Intelligence</span>
          </h1>

          <p style={{ color: 'var(--text-2)', fontSize: '1.08rem', lineHeight: 1.7, maxWidth: '700px' }}>
            StudyHub AI combines the best aspects of <strong>Google Keep (Notes)</strong>, <strong>Notion (Organization)</strong>, <strong>GitHub (Projects)</strong>, and <strong>Educational AI</strong> into one seamless self-study management system.
          </p>

          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center', marginTop: '0.75rem' }}>
            <button
              type="button"
              className="pinterest-btn"
              onClick={() => navigate(isAuthenticated ? '/dashboard' : '/login')}
              style={{ padding: '0.85rem 2.2rem', borderRadius: '99px', fontSize: '1rem' }}
            >
              {isAuthenticated ? 'Enter Dashboard' : 'Get Started Now'} <ArrowRight size={18} />
            </button>
            <button
              type="button"
              className="category-pill"
              onClick={() => navigate(isAuthenticated ? '/dashboard' : '/login')}
              style={{ padding: '0.85rem 1.8rem', borderRadius: '99px', fontSize: '0.92rem' }}
            >
              Sign In to Portal
            </button>
          </div>
        </div>

        {/* ── STATS BAR ── */}
        <div id="stats" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.25rem' }}>
          {stats.map(s => (
            <div key={s.label} className="glass-panel" style={{ padding: '1.75rem', borderRadius: '24px', textAlign: 'center' }}>
              <div style={{ fontSize: '2.4rem', fontWeight: 900, color: 'var(--red)', fontFamily: "'Outfit', sans-serif" }}>
                {s.value}
              </div>
              <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-1)', marginTop: '0.2rem' }}>
                {s.label}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-3)', marginTop: '0.15rem' }}>
                {s.sub}
              </div>
            </div>
          ))}
        </div>

        {/* ── FEATURES GRID ── */}
        <div id="features">
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--red)', textTransform: 'uppercase', letterSpacing: '1px' }}>
              All-In-One Platform Features
            </span>
            <h2 style={{ fontSize: '2rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginTop: '0.25rem' }}>
              Built for Academic Excellence
            </h2>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1.5rem' }}>
            {features.map(({ title, desc, icon: Icon, color }) => (
              <div
                key={title}
                className="glass-panel"
                style={{
                  padding: '1.85rem', borderRadius: '24px',
                  display: 'flex', flexDirection: 'column', gap: '0.85rem',
                  transition: 'all 0.2s ease', border: '1px solid var(--border)'
                }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = color; e.currentTarget.style.transform = 'translateY(-3px)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = ''; }}
              >
                <div style={{ width: '48px', height: '48px', borderRadius: '16px', background: `${color}18`, border: `1px solid ${color}35`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={24} color={color} />
                </div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif" }}>
                  {title}
                </h3>
                <p style={{ fontSize: '0.88rem', color: 'var(--text-2)', lineHeight: 1.6 }}>
                  {desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* ── SECURITY & PRIVACY HIGHLIGHT ── */}
        <div id="security" className="glass-panel" style={{ padding: '2.5rem', borderRadius: '28px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1.5rem' }}>
          <div style={{ maxWidth: '580px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#10b981', fontWeight: 800, fontSize: '0.85rem', textTransform: 'uppercase' }}>
              <ShieldCheck size={18} /> Enterprise Security & Privacy
            </div>
            <h3 style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginTop: '0.35rem' }}>
              Strict User Data Isolation & JWT Protection
            </h3>
            <p style={{ color: 'var(--text-2)', fontSize: '0.9rem', marginTop: '0.5rem', lineHeight: 1.6 }}>
              Every account operates within isolated Supabase database records. Your uploaded syllabus PDFs, notes, research queries, and study schedules remain strictly private to your authenticated account.
            </p>
          </div>

          <button
            type="button"
            className="pinterest-btn"
            onClick={() => navigate(isAuthenticated ? '/dashboard' : '/login')}
            style={{ padding: '0.85rem 2rem', borderRadius: '14px', fontSize: '0.95rem' }}
          >
            <span>Launch StudyHub AI</span> <ArrowRight size={16} />
          </button>
        </div>

        {/* ── PUBLIC FOOTER ── */}
        <footer style={{ borderTop: '1px solid var(--border)', paddingTop: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', fontSize: '0.83rem', color: 'var(--text-3)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <GraduationCap size={20} color="var(--red)" />
            <span style={{ fontWeight: 800, color: '#fff' }}>StudyHub AI Platform</span>
            <span>© 2026 All Rights Reserved.</span>
          </div>

          <div style={{ display: 'flex', gap: '1.5rem' }}>
            <span style={{ cursor: 'pointer' }} onClick={() => navigate(isAuthenticated ? '/dashboard' : '/login')}>Student Portal</span>
            <span style={{ cursor: 'pointer' }} onClick={() => navigate(isAuthenticated ? '/dashboard' : '/login')}>Privacy Policy</span>
            <span style={{ cursor: 'pointer' }} onClick={() => navigate(isAuthenticated ? '/dashboard' : '/login')}>Terms of Service</span>
          </div>
        </footer>

      </div>
    </div>
  );
};

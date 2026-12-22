import React, { useState } from 'react';
import { useResearch } from '../../context/ResearchContext';
import {
  HelpCircle, MessageSquare, Bug, Shield, BookOpen,
  ChevronDown, ChevronUp, Send, CheckCircle2, AlertCircle, FileText, ExternalLink
} from 'lucide-react';

const FAQS = [
  {
    cat: 'Account & Login',
    q: 'How does user data isolation work in StudyHub AI?',
    a: 'Each student account is strictly isolated using Supabase authentication and JWT security. Your notes, study projects, PDFs, and research sessions are tied to your unique User ID and cannot be accessed by any other user.'
  },
  {
    cat: 'AI Assistant',
    q: 'What educational topics can the Global AI Assistant help with?',
    a: 'StudyHub AI is specialized for academic productivity, including DSA, Programming (Python, C++, Java, JS), Math, Computer Science, Engineering, Research Papers, Resume Guidance, and Exam Preparation. Questions outside the educational domain are politely declined.'
  },
  {
    cat: 'Study Planner',
    q: 'How does the AI Study Planner reschedule missed tasks?',
    a: 'If you fall behind or mark tasks as pending, click "Reschedule Missed Tasks". The AI will automatically rebalance your remaining topics into available buffer days without increasing burnout risk.'
  },
  {
    cat: 'Notes & Reminders',
    q: 'How do note reminders work?',
    a: 'When creating or editing a note, enable "Set Scheduled Reminder", choose a date/time and repeat frequency (One-time, Daily, Weekly, Monthly). Alerts will appear in your top Header Notification Center.'
  },
  {
    cat: 'GitConnect',
    q: 'Is my GitHub password required for GitConnect?',
    a: 'No! GitConnect uses GitHub\'s public REST API and Google OAuth. You only enter your GitHub username or sign in with Google — passwords or secret keys are never requested or stored.'
  }
];

export const HelpSupport = () => {
  const { showToast } = useResearch();

  const [activeTab, setActiveTab] = useState('faqs'); // 'faqs' | 'contact' | 'bug' | 'terms'
  const [openFaqIdx, setOpenFaqIdx] = useState(0);

  // Contact Form state
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [isSending, setIsSending] = useState(false);

  // Bug Report state
  const [bugTitle, setBugTitle] = useState('');
  const [bugDesc, setBugDesc] = useState('');

  const handleContactSubmit = (e) => {
    e.preventDefault();
    if (!contactSubject.trim() || !contactMessage.trim()) return;

    setIsSending(true);
    setTimeout(() => {
      setIsSending(false);
      setContactSubject('');
      setContactMessage('');
      showToast('Support ticket submitted! Our team will respond shortly. ✉️', 'success');
    }, 800);
  };

  const handleBugSubmit = (e) => {
    e.preventDefault();
    if (!bugTitle.trim() || !bugDesc.trim()) return;

    setIsSending(true);
    setTimeout(() => {
      setIsSending(false);
      setBugTitle('');
      setBugDesc('');
      showToast('Bug report logged! Thank you for helping us improve. 🐛', 'success');
    }, 800);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '900px' }}>

      {/* Banner */}
      <div
        className="glass-panel"
        style={{
          padding: '1.75rem 2rem', borderRadius: '24px',
          background: 'linear-gradient(135deg, rgba(128, 85, 246,0.12) 0%, rgba(99,102,241,0.12) 100%)',
          border: '1px solid rgba(128, 85, 246,0.2)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem'
        }}
      >
        <div>
          <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--red)', textTransform: 'uppercase', letterSpacing: '1px' }}>
            Help & Support Center ❓
          </span>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginTop: '0.25rem' }}>
            How can we help your studies today?
          </h2>
          <p style={{ color: 'var(--text-2)', fontSize: '0.88rem', marginTop: '0.35rem' }}>
            Browse FAQs, contact support, report bugs, or view platform guidelines.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {[
            { id: 'faqs', label: 'FAQs & Guide' },
            { id: 'contact', label: 'Contact Support' },
            { id: 'bug', label: 'Report Bug' },
            { id: 'terms', label: 'Privacy & Terms' },
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              className={`category-pill ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              style={{ fontSize: '0.8rem' }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── TAB 1: FAQS ACCORDION ── */}
      {activeTab === 'faqs' && (
        <div className="glass-panel" style={{ padding: '2rem', borderRadius: '24px' }}>
          <h3 style={{ fontSize: '1.2rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <BookOpen size={20} color="var(--red)" /> Frequently Asked Questions
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {FAQS.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={idx}
                  style={{
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border)',
                    borderRadius: '16px',
                    overflow: 'hidden',
                    transition: 'all 0.2s',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    style={{
                      width: '100%', padding: '1rem 1.25rem',
                      background: 'none', border: 'none', color: '#fff',
                      fontWeight: 700, fontSize: '0.92rem', cursor: 'pointer',
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      textAlign: 'left',
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <span style={{ fontSize: '0.72rem', padding: '0.15rem 0.5rem', borderRadius: '99px', background: 'rgba(128, 85, 246,0.15)', color: '#25C8F5', fontWeight: 700 }}>
                        {faq.cat}
                      </span>
                      {faq.q}
                    </span>
                    {isOpen ? <ChevronUp size={18} color="var(--text-3)" /> : <ChevronDown size={18} color="var(--text-3)" />}
                  </button>

                  {isOpen && (
                    <div style={{ padding: '0 1.25rem 1.25rem 1.25rem', color: 'var(--text-2)', fontSize: '0.86rem', lineHeight: 1.6, borderTop: '1px solid var(--border)', paddingTop: '0.85rem' }}>
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── TAB 2: CONTACT SUPPORT ── */}
      {activeTab === 'contact' && (
        <form onSubmit={handleContactSubmit} className="glass-panel" style={{ padding: '2rem', borderRadius: '24px', display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '600px' }}>
          <h3 style={{ fontSize: '1.2rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <MessageSquare size={20} color="#6366f1" /> Contact Support Team
          </h3>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-3)' }}>Have a question or feedback? Send us a message and our team will get back to you.</p>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Subject / Topic *</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Question about Study Planner algorithm"
              value={contactSubject}
              onChange={(e) => setContactSubject(e.target.value)}
              required
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Message Details *</label>
            <textarea
              className="form-textarea"
              rows={4}
              placeholder="Describe your issue or feedback in detail..."
              value={contactMessage}
              onChange={(e) => setContactMessage(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="pinterest-btn" disabled={isSending} style={{ width: 'fit-content', borderRadius: '12px', padding: '0.7rem 1.5rem' }}>
            <Send size={16} />
            <span>{isSending ? 'Sending...' : 'Submit Message'}</span>
          </button>
        </form>
      )}

      {/* ── TAB 3: REPORT A BUG ── */}
      {activeTab === 'bug' && (
        <form onSubmit={handleBugSubmit} className="glass-panel" style={{ padding: '2rem', borderRadius: '24px', display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '600px' }}>
          <h3 style={{ fontSize: '1.2rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Bug size={20} color="#ef4444" /> Report a Bug
          </h3>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-3)' }}>Found an error or broken feature? Report it so we can fix it quickly.</p>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Bug Summary *</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Error when saving note reminder"
              value={bugTitle}
              onChange={(e) => setBugTitle(e.target.value)}
              required
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Steps to Reproduce & Expected Result *</label>
            <textarea
              className="form-textarea"
              rows={4}
              placeholder="1. Go to Notes page&#10;2. Click set scheduled reminder&#10;3. Observed error..."
              value={bugDesc}
              onChange={(e) => setBugDesc(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="pinterest-btn" disabled={isSending} style={{ width: 'fit-content', borderRadius: '12px', padding: '0.7rem 1.5rem' }}>
            <Bug size={16} />
            <span>{isSending ? 'Logging Bug...' : 'Submit Bug Report'}</span>
          </button>
        </form>
      )}

      {/* ── TAB 4: PRIVACY & TERMS ── */}
      {activeTab === 'terms' && (
        <div className="glass-panel" style={{ padding: '2rem', borderRadius: '24px', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <h3 style={{ fontSize: '1.2rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Shield size={20} color="#10b981" /> Privacy Policy & Terms of Service
          </h3>

          <div style={{ background: 'rgba(0,0,0,0.25)', padding: '1.25rem', borderRadius: '16px', border: '1px solid var(--border)', fontSize: '0.88rem', color: 'var(--text-2)', lineHeight: 1.7 }}>
            <h4 style={{ fontWeight: 800, color: '#fff', marginBottom: '0.4rem' }}>1. Data Privacy & Isolation</h4>
            <p style={{ marginBottom: '1rem' }}>
              StudyHub AI operates under strict data isolation principles. Each user's documents, study notes, research sessions, and projects are isolated using Supabase JWT authentication. No user can view or access data belonging to another account.
            </p>

            <h4 style={{ fontWeight: 800, color: '#fff', marginBottom: '0.4rem' }}>2. AI & Educational Data Usage</h4>
            <p style={{ marginBottom: '1rem' }}>
              All queries sent to the Global AI Tutor are strictly used to generate real-time educational responses, study plans, and document summaries. Educational documents uploaded for analysis are processed securely in context memory.
            </p>

            <h4 style={{ fontWeight: 800, color: '#fff', marginBottom: '0.4rem' }}>3. GitConnect OAuth</h4>
            <p>
              GitConnect interacts exclusively with public GitHub REST APIs or secure Google OAuth. Passwords and private credentials are never requested or stored.
            </p>
          </div>
        </div>
      )}

    </div>
  );
};

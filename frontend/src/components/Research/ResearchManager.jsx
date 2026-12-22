import React, { useState, useEffect } from 'react';
import { useResearch } from '../../context/ResearchContext';
import { sendAiChatStrictAPI } from '../../services/api';
import {
  Search, BookOpen, Bookmark, FileText, Sparkles,
  Share2, Download, Copy, Plus, Filter, CheckCircle2,
  GitCompare, Layers, ExternalLink, BookmarkCheck
} from 'lucide-react';

export const ResearchManager = () => {
  const { showToast } = useResearch();

  const [activeSubTab, setActiveSubTab] = useState('new'); // 'new' | 'saved' | 'papers' | 'bookmarks'
  const [topicInput, setTopicInput] = useState('');
  const [searchFilter, setSearchFilter] = useState('All');
  const [isSearching, setIsSearching] = useState(false);
  const [currentResult, setCurrentResult] = useState(null);

  // Saved Research Sessions (persisted in localStorage)
  const [savedSessions, setSavedSessions] = useState(() => {
    const saved = localStorage.getItem('studyhub_research_sessions');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { }
    }
    return [
      {
        id: 'res-1',
        topic: 'Attention Mechanisms in Transformer Networks',
        summary: 'Literature review of Scaled Dot-Product Attention vs Multi-Head Self-Attention in NLP & Computer Vision.',
        citation: 'Vaswani et al., "Attention Is All You Need", NeurIPS 2017.',
        category: 'Computer Science',
        bookmarked: true,
        createdAt: new Date().toISOString(),
      }
    ];
  });

  const [citationFormat, setCitationFormat] = useState('IEEE'); // 'IEEE' | 'APA' | 'BibTeX'

  useEffect(() => {
    localStorage.setItem('studyhub_research_sessions', JSON.stringify(savedSessions));
  }, [savedSessions]);

  const handlePerformResearch = async (e) => {
    e.preventDefault();
    if (!topicInput.trim()) return;

    setIsSearching(true);
    const query = topicInput.trim();

    const prompt = `Perform comprehensive academic research on: "${query}".
Provide:
1. **Executive Summary & Background**
2. **Current State of Research & Key Literature**
3. **Core Methodologies & Algorithms**
4. **Key Citations (IEEE & APA)**
5. **Research Gaps & Future Directions**

Format cleanly with Markdown headers and bullet points.`;

    try {
      const res = await sendAiChatStrictAPI({ prompt, category: 'Academic Research' });
      const resultText = res?.data?.response || '';
      if (!resultText) {
        throw new Error('AI returned an empty research response. Please try again.');
      }

      const newSession = {
        id: 'res-' + Date.now(),
        topic: query,
        summary: resultText,
        citation: `${query} Research Review (${new Date().getFullYear()}). StudyHub AI Academic Repository.`,
        category: searchFilter === 'All' ? 'Computer Science' : searchFilter,
        bookmarked: false,
        createdAt: new Date().toISOString(),
      };

      setCurrentResult(newSession);
      setSavedSessions(prev => [newSession, ...prev]);
      showToast('AI Research Synthesis generated & saved!', 'success');
    } catch (err) {
      showToast(err?.message || 'Could not generate research synthesis. Please check AI service and try again.', 'error');
    } finally {
      setIsSearching(false);
    }
  };

  const toggleBookmark = (id) => {
    setSavedSessions(prev =>
      prev.map(s => s.id === id ? { ...s, bookmarked: !s.bookmarked } : s)
    );
    showToast('Bookmark updated.', 'info');
  };

  const copyCitation = (text) => {
    navigator.clipboard.writeText(text);
    showToast('Citation copied to clipboard! 📋', 'success');
  };

  const bookmarkedSessions = savedSessions.filter(s => s.bookmarked);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* Header Banner */}
      <div
        className="glass-panel"
        style={{
          padding: '1.75rem 2rem', borderRadius: '24px',
          background: 'linear-gradient(135deg, rgba(99,102,241,0.12) 0%, rgba(128, 85, 246,0.12) 100%)',
          border: '1px solid rgba(99,102,241,0.25)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem'
        }}
      >
        <div>
          <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#818cf8', textTransform: 'uppercase', letterSpacing: '1px' }}>
            Academic Research Portal 🔬
          </span>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginTop: '0.25rem' }}>
            AI Literature Synthesis & Paper Search
          </h2>
          <p style={{ color: 'var(--text-2)', fontSize: '0.88rem', marginTop: '0.35rem' }}>
            Search academic topics, generate literature reviews, format citations, and bookmark research papers.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem' }}>
          {['IEEE', 'APA', 'BibTeX'].map(fmt => (
            <button
              key={fmt}
              type="button"
              className={`category-pill ${citationFormat === fmt ? 'active' : ''}`}
              onClick={() => setCitationFormat(fmt)}
              style={{ fontSize: '0.78rem' }}
            >
              Format: {fmt}
            </button>
          ))}
        </div>
      </div>

      {/* Sub-Nav Bar */}
      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
        {[
          { id: 'new', label: 'New Research & Search' },
          { id: 'saved', label: `Saved Sessions (${savedSessions.length})` },
          { id: 'bookmarks', label: `Bookmarks (${bookmarkedSessions.length})` },
        ].map(tab => (
          <button
            key={tab.id}
            type="button"
            className={`category-pill ${activeSubTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveSubTab(tab.id)}
            style={{ fontSize: '0.8rem', padding: '0.45rem 1rem' }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── TAB 1: NEW RESEARCH SEARCH ── */}
      {activeSubTab === 'new' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

          <form onSubmit={handlePerformResearch} className="glass-panel" style={{ padding: '1.75rem', borderRadius: '24px' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Sparkles size={18} color="var(--red)" /> Perform AI Academic Research
            </h3>

            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', flex: 1, minWidth: '280px' }}>
                <Search size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} />
                <input
                  type="text"
                  className="form-input"
                  placeholder="Enter research topic, paper title, or hypothesis (e.g. Graph Neural Networks in Drug Discovery)..."
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  required
                  style={{ paddingLeft: '2.8rem', borderRadius: '12px', fontSize: '0.92rem' }}
                />
              </div>

              <button
                type="submit"
                className="pinterest-btn"
                disabled={isSearching || !topicInput.trim()}
                style={{ borderRadius: '12px', padding: '0 1.5rem', fontSize: '0.92rem', height: '46px' }}
              >
                <Sparkles size={16} />
                {isSearching ? 'Synthesizing Research...' : 'Start Research'}
              </button>
            </div>
          </form>

          {/* Current Research Output */}
          {currentResult && (
            <div className="glass-panel" style={{ padding: '2rem', borderRadius: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <span style={{ fontSize: '0.75rem', padding: '0.2rem 0.6rem', borderRadius: '99px', background: 'rgba(99,102,241,0.15)', color: '#818cf8', fontWeight: 700 }}>
                    {currentResult.category}
                  </span>
                  <h3 style={{ fontSize: '1.3rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginTop: '0.4rem' }}>
                    {currentResult.topic}
                  </h3>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="button"
                    className="category-pill"
                    onClick={() => toggleBookmark(currentResult.id)}
                    style={{ fontSize: '0.8rem' }}
                  >
                    <Bookmark size={14} fill={currentResult.bookmarked ? 'currentColor' : 'none'} />
                    {currentResult.bookmarked ? 'Bookmarked' : 'Bookmark'}
                  </button>
                  <button
                    type="button"
                    className="category-pill"
                    onClick={() => copyCitation(currentResult.citation)}
                    style={{ fontSize: '0.8rem' }}
                  >
                    <Copy size={14} /> Copy Citation ({citationFormat})
                  </button>
                </div>
              </div>

              {/* Research Text Body */}
              <div style={{ fontSize: '0.9rem', color: 'var(--text-2)', lineHeight: 1.7, whiteSpace: 'pre-line', background: 'rgba(0,0,0,0.25)', padding: '1.5rem', borderRadius: '16px', border: '1px solid var(--border)' }}>
                {currentResult.summary}
              </div>

              {/* Citation Footer Box */}
              <div style={{ marginTop: '1.25rem', padding: '1rem 1.25rem', borderRadius: '14px', background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.25)', fontSize: '0.82rem', color: '#818cf8' }}>
                <strong>Generated Citation ({citationFormat}):</strong> {currentResult.citation}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── TAB 2: SAVED RESEARCH SESSIONS ── */}
      {(activeSubTab === 'saved' || activeSubTab === 'bookmarks') && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
          {(activeSubTab === 'bookmarks' ? bookmarkedSessions : savedSessions).map(res => (
            <div
              key={res.id}
              className="glass-panel"
              style={{
                padding: '1.35rem', borderRadius: '20px',
                display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem'
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.4rem' }}>
                  <span style={{ fontSize: '0.7rem', padding: '0.15rem 0.55rem', borderRadius: '99px', background: 'rgba(128, 85, 246,0.12)', color: '#25C8F5', fontWeight: 700 }}>
                    {res.category}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleBookmark(res.id)}
                    style={{ background: 'none', border: 'none', color: res.bookmarked ? '#f59e0b' : 'var(--text-3)', cursor: 'pointer' }}
                  >
                    <Bookmark size={16} fill={res.bookmarked ? '#f59e0b' : 'none'} />
                  </button>
                </div>

                <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#f8fafc', marginBottom: '0.4rem', fontFamily: "'Outfit', sans-serif" }}>
                  {res.topic}
                </h4>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-2)', lineHeight: 1.6, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {res.summary}
                </p>
              </div>

              <div style={{ paddingTop: '0.6rem', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-3)' }}>
                  {new Date(res.createdAt).toLocaleDateString()}
                </span>
                <button
                  type="button"
                  onClick={() => copyCitation(res.citation)}
                  style={{ background: 'none', border: 'none', color: '#818cf8', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                >
                  <Copy size={13} /> Copy Citation
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

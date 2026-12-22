import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useResearch } from '../../context/ResearchContext';
import {
  fetchAiDocFilesAPI, fetchAiDocHistoryAPI, analyzeAiDocAPI, formatBytes
} from '../../services/api';
import { AiOrb3D } from '../ThreeD/AiOrb3D';
import {
  FileText, Send, Sparkles, BookOpen, HelpCircle, ListChecks,
  Lightbulb, Upload, CheckCircle2, AlertCircle
} from 'lucide-react';

const MODES = [
  { id: 'qa', label: 'Ask Question', icon: HelpCircle },
  { id: 'summary', label: 'Chapter Summary', icon: BookOpen },
  { id: 'mcq', label: 'Generate MCQs', icon: ListChecks },
  { id: 'short_answer', label: 'Short Answer Qs', icon: FileText },
  { id: 'explain', label: 'Simple Explain', icon: Lightbulb },
  { id: 'revision_notes', label: 'Revision Notes', icon: Sparkles }
];

export const AiDocAssistantPage = () => {
  const navigate = useNavigate();
  const { showToast } = useResearch();

  const [files, setFiles] = useState([]);
  const [selectedFileId, setSelectedFileId] = useState('');
  const [mode, setMode] = useState('qa');
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState([]);
  const [loadingFiles, setLoadingFiles] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadFiles = useCallback(async () => {
    setLoadingFiles(true);
    setErrorMsg('');
    try {
      const res = await fetchAiDocFilesAPI();
      const list = res.data || [];
      setFiles(list);
      if (list.length > 0 && !selectedFileId) {
        setSelectedFileId(list[0].id);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoadingFiles(false);
    }
  }, [selectedFileId]);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  useEffect(() => {
    if (!selectedFileId) return;
    fetchAiDocHistoryAPI(selectedFileId)
      .then((res) => setHistory(res.data || []))
      .catch(() => setHistory([]));
  }, [selectedFileId]);

  const handleAnalyze = async (e) => {
    e?.preventDefault();
    if (!selectedFileId) {
      showToast('Select or upload a PDF/text document first.', 'error');
      return;
    }
    if ((mode === 'qa' || mode === 'explain') && !question.trim()) {
      showToast('Please enter a question or concept to explain.', 'error');
      return;
    }
    setAnalyzing(true);
    setErrorMsg('');
    try {
      const res = await analyzeAiDocAPI(selectedFileId, mode, question.trim());
      setHistory((prev) => [res.data, ...prev]);
      setQuestion('');
      showToast(
        res.data.grounded
          ? 'Grounded answer generated from document!'
          : 'Note: answer was not found inside the uploaded document.',
        res.data.grounded ? 'success' : 'info'
      );
    } catch (err) {
      setErrorMsg(err.message);
      showToast(err.message, 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div
        className="glass-panel"
        style={{
          padding: '1.5rem 1.75rem', borderRadius: '24px',
          background: 'linear-gradient(135deg, rgba(104,65,220,0.22) 0%, rgba(37,200,245,0.12) 100%)',
          border: '1px solid var(--border-bright)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <AiOrb3D
            size={50}
            state={
              analyzing
                ? 'thinking'
                : errorMsg
                ? 'error'
                : question.trim()
                ? 'listening'
                : 'idle'
            }
          />
          <div>
            <h2 style={{ fontSize: '1.45rem', fontWeight: 800 }}>AI Document Assistant</h2>
            <p style={{ color: 'var(--text-2)', fontSize: '0.86rem', marginTop: '0.15rem' }}>
              Strictly grounded PDF & notes analysis — summarizes, generates MCQs, and refuses to invent facts outside your file.
            </p>
          </div>
        </div>
        <button type="button" className="btn-secondary" onClick={() => navigate('/shared-files')}>
          <Upload size={15} /> Upload PDF
        </button>
      </div>

      {errorMsg && (
        <div style={{ padding: '0.85rem 1.1rem', borderRadius: '14px', background: 'var(--error-soft)', border: '1px solid rgba(255,100,124,0.35)', color: 'var(--error)', fontSize: '0.85rem', fontWeight: 600 }}>
          {errorMsg}
        </div>
      )}

      {loadingFiles ? (
        <div className="empty-state"><div className="spinner" /></div>
      ) : files.length === 0 ? (
        <div className="glass-panel empty-state" style={{ borderRadius: '22px' }}>
          <div className="empty-state-icon"><FileText size={30} /></div>
          <h4 style={{ fontWeight: 800 }}>No PDF or text documents available</h4>
          <p style={{ color: 'var(--text-2)', fontSize: '0.85rem', maxWidth: '380px' }}>
            Upload a PDF, TXT, or Markdown study document in Shared Files (or have a friend share one with you) to analyze it with AI.
          </p>
          <button type="button" className="btn-primary" onClick={() => navigate('/shared-files')}>
            <Upload size={16} /> Go to Shared Files
          </button>
        </div>
      ) : (
        <div className="dashboard-main-grid">
          {/* Left: Selector + Modes + Prompt */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="glass-panel" style={{ padding: '1.25rem', borderRadius: '20px', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div>
                <label className="form-label">Select Authorized Document (Owned or Shared With You)</label>
                <select className="form-select" value={selectedFileId} onChange={(e) => setSelectedFileId(e.target.value)}>
                  {files.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.title} ({f.file_type.toUpperCase()}, {formatBytes(f.file_size_bytes)}) — {f.owner?.name || 'You'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="form-label">AI Action Mode</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))', gap: '0.5rem' }}>
                  {MODES.map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setMode(id)}
                      style={{
                        padding: '0.6rem 0.7rem', borderRadius: '12px', cursor: 'pointer',
                        border: mode === id ? '1.5px solid var(--cyan)' : '1px solid var(--border)',
                        background: mode === id ? 'var(--cyan-soft)' : 'var(--bg-elevated)',
                        color: mode === id ? 'var(--cyan)' : 'var(--text-2)',
                        fontWeight: 700, fontSize: '0.78rem',
                        display: 'flex', alignItems: 'center', gap: '0.4rem', fontFamily: 'inherit'
                      }}
                    >
                      <Icon size={14} /> {label}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleAnalyze} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {(mode === 'qa' || mode === 'explain') && (
                  <textarea
                    className="form-textarea"
                    rows={3}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder={
                      mode === 'qa'
                        ? 'Ask a specific question about the selected document...'
                        : 'Enter a concept from the document to explain simply...'
                    }
                  />
                )}
                <button type="submit" className="btn-primary" disabled={analyzing} style={{ width: 'fit-content' }}>
                  <Send size={15} /> {analyzing ? 'Extracting & Analyzing…' : 'Run AI Analysis'}
                </button>
              </form>
            </div>

            {/* Results History */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {history.length === 0 ? (
                <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '18px', color: 'var(--text-3)', fontSize: '0.85rem', textAlign: 'center' }}>
                  Results for this document will appear here and stay saved to your private history.
                </div>
              ) : (
                history.map((item) => (
                  <div key={item.id || item.created_at} className="glass-panel" style={{ padding: '1.25rem', borderRadius: '20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.6rem' }}>
                      <span className="status-badge" style={{ background: item.grounded ? 'var(--success-soft)' : 'var(--warning-soft)', color: item.grounded ? 'var(--success)' : 'var(--warning)' }}>
                        {item.grounded ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                        {item.grounded ? 'Grounded in Document' : 'Not Found in Document'}
                      </span>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-3)' }}>
                        {item.mode.replace('_', ' ').toUpperCase()} · {new Date(item.created_at).toLocaleString()}
                      </span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--violet-light)', marginBottom: '0.55rem' }}>
                      {item.prompt}
                    </div>
                    {Array.isArray(item.citations) && item.citations.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '0.55rem' }}>
                        {item.citations.map((c, ci) => (
                          <span key={ci} className="status-badge" style={{ background: 'var(--cyan-soft)', color: 'var(--cyan)', fontSize: '0.68rem' }}>
                            Page {c.page}
                          </span>
                        ))}
                      </div>
                    )}
                    <div style={{ fontSize: '0.86rem', color: 'var(--text-2)', lineHeight: 1.7, whiteSpace: 'pre-line', background: 'var(--bg-elevated)', padding: '1rem', borderRadius: '14px', border: '1px solid var(--border)' }}>
                      {item.response}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Right Sidebar: Tips & Security Note */}
          <div className="glass-panel" style={{ padding: '1.25rem', borderRadius: '20px', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <h3 style={{ fontSize: '0.98rem', fontWeight: 800 }}>How Document Security Works</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-2)', lineHeight: 1.6 }}>
              Every analysis verifies your JWT and Supabase Row Level Security permissions before reading the file from private Storage.
            </p>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-2)', lineHeight: 1.6 }}>
              Gemini runs exclusively on the backend — secret API keys are never sent to the browser.
            </p>
            <div style={{ padding: '0.75rem', borderRadius: '12px', background: 'var(--violet-soft)', border: '1px solid var(--border-bright)', fontSize: '0.78rem', color: 'var(--text-1)' }}>
              <strong>Anti-Hallucination Guard:</strong> If your question isn't answered in the document, the assistant clearly tells you instead of guessing.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

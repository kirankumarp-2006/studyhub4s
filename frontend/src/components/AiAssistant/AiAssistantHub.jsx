import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useResearch } from '../../context/ResearchContext';
import {
  fetchAiConversationsAPI,
  createAiConversationAPI,
  renameAiConversationAPI,
  deleteAiConversationAPI,
  fetchAiMessagesAPI,
  clearAiMessagesAPI,
  sendAiChatStrictAPI
} from '../../services/api';
import { AiOrb3D } from '../ThreeD/AiOrb3D';
import {
  Send, Plus, Trash2, Edit2, RotateCcw, Copy, Check,
  MessageSquare, Eraser, AlertCircle, Sparkles, X
} from 'lucide-react';

const AI_MODES = [
  { id: 'qa', label: 'Tutor Q&A' },
  { id: 'explain_simple', label: 'Simple English' },
  { id: 'programming', label: 'Programming' },
  { id: 'mcqs', label: 'Generate MCQs' },
  { id: 'flashcards', label: 'Flashcards' },
  { id: 'revision_notes', label: 'Revision Notes' }
];

const QUICK_PROMPTS = [
  'Explain dynamic programming vs greedy algorithms with an example',
  'Create 5 MCQs on Operating Systems deadlocks with explanations',
  'Make flashcards for DBMS normalization (1NF, 2NF, 3NF, BCNF)',
  'Explain Big-O notation in simple English'
];

// Clean Markdown + Code Block Renderer
const MessageContent = ({ content, isUser }) => {
  const [copiedIdx, setCopiedIdx] = useState(null);
  if (isUser) {
    return <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6, fontSize: '0.9rem' }}>{content}</div>;
  }

  const codeRegex = /```(\w+)?\n([\s\S]*?)```/g;
  const parts = [];
  let last = 0;
  let match;
  while ((match = codeRegex.exec(content || '')) !== null) {
    if (match.index > last) parts.push({ type: 'text', value: content.slice(last, match.index) });
    parts.push({ type: 'code', lang: match[1] || 'text', value: match[2].trim() });
    last = match.index + match[0].length;
  }
  if (last < (content || '').length) {
    parts.push({ type: 'text', value: content.slice(last) });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', fontSize: '0.88rem', lineHeight: 1.68, color: 'var(--text-1)' }}>
      {parts.map((part, idx) =>
        part.type === 'code' ? (
          <div key={idx} style={{ borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--border)', background: '#090D1A' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.35rem 0.75rem', background: 'var(--bg-elevated)', fontSize: '0.7rem', color: 'var(--cyan)', fontWeight: 700 }}>
              <span>{part.lang.toUpperCase()}</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(part.value);
                  setCopiedIdx(idx);
                  setTimeout(() => setCopiedIdx(null), 1500);
                }}
                style={{ background: 'none', border: 'none', color: 'var(--text-2)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.7rem' }}
              >
                {copiedIdx === idx ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy</>}
              </button>
            </div>
            <pre style={{ margin: 0, padding: '0.85rem', overflowX: 'auto', fontSize: '0.8rem', fontFamily: 'ui-monospace, SFMono-Regular, monospace', color: '#E2E8F0' }}>
              <code>{part.value}</code>
            </pre>
          </div>
        ) : (
          <div key={idx} style={{ whiteSpace: 'pre-wrap' }}>{part.value.trim()}</div>
        )
      )}
    </div>
  );
};

export const AiAssistantHub = () => {
  const { user } = useAuth();
  const { showToast } = useResearch();

  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState('');
  const [messages, setMessages] = useState([]);
  const [mode, setMode] = useState('qa');
  const [input, setInput] = useState('');
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const [failedPrompt, setFailedPrompt] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Rename state
  const [renamingId, setRenamingId] = useState('');
  const [renameText, setRenameText] = useState('');

  const bottomRef = useRef(null);

  const activeConvIdRef = useRef('');
  useEffect(() => {
    activeConvIdRef.current = activeConvId;
  }, [activeConvId]);

  const loadConversations = useCallback(async () => {
    setLoadingConvs(true);
    setErrorMsg('');
    try {
      const res = await fetchAiConversationsAPI();
      const list = res.data || [];
      setConversations(list);
      if (list.length > 0 && !activeConvIdRef.current) {
        setActiveConvId(list[0].id);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoadingConvs(false);
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return;
    }
    setLoadingMsgs(true);
    fetchAiMessagesAPI(activeConvId)
      .then((res) => setMessages(res.data || []))
      .catch(() => setMessages([]))
      .finally(() => setLoadingMsgs(false));
  }, [activeConvId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleNewConversation = async (initialTitle = 'New Conversation') => {
    try {
      const res = await createAiConversationAPI(initialTitle.slice(0, 60));
      setConversations((prev) => [res.data, ...prev]);
      setActiveConvId(res.data.id);
      setMessages([]);
      setFailedPrompt('');
      return res.data.id;
    } catch (err) {
      showToast(err.message, 'error');
      return null;
    }
  };

  const handleRenameSubmit = async (id) => {
    if (!renameText.trim()) return;
    try {
      const res = await renameAiConversationAPI(id, renameText.trim());
      setConversations((prev) => prev.map((c) => (c.id === id ? res.data : c)));
      setRenamingId('');
      setRenameText('');
      showToast('Conversation renamed.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteConversation = async (id) => {
    try {
      await deleteAiConversationAPI(id);
      const next = conversations.filter((c) => c.id !== id);
      setConversations(next);
      if (activeConvId === id) {
        setActiveConvId(next[0]?.id || '');
        setMessages([]);
      }
      showToast('Conversation deleted.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleClearChat = async () => {
    if (!activeConvId || messages.length === 0) return;
    try {
      await clearAiMessagesAPI(activeConvId);
      setMessages([]);
      showToast('Conversation cleared.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSend = async (promptOverride) => {
    const query = (promptOverride !== undefined ? promptOverride : input).trim();
    if (!query || sending) return;

    setErrorMsg('');
    setFailedPrompt('');
    setInput('');
    setSending(true);

    let convId = activeConvId;
    if (!convId) {
      convId = await handleNewConversation(query.slice(0, 48));
    } else if (messages.length === 0) {
      // Auto-title empty conversation from first question
      renameAiConversationAPI(convId, query.slice(0, 48))
        .then((res) => setConversations((prev) => prev.map((c) => (c.id === convId ? res.data : c))))
        .catch(() => {});
    }

    const tempUser = { id: 'u-' + Date.now(), role: 'user', content: query, created_at: new Date().toISOString() };
    const historyForApi = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, tempUser]);

    try {
      const res = await sendAiChatStrictAPI({
        prompt: query,
        mode,
        category: mode,
        history: historyForApi,
        conversationId: convId || undefined
      });
      const aiMsg = {
        id: 'a-' + Date.now(),
        role: 'assistant',
        content: res.data.response,
        model_used: res.data.modelUsed,
        created_at: res.data.createdAt
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempUser.id));
      setFailedPrompt(query);
      setErrorMsg(err.message || 'AI request failed. Please retry.');
      showToast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 270px) minmax(0, 1fr)', gap: '1rem', minHeight: '72vh' }} className="ai-hub-grid">
      {/* Left: Conversation History Sidebar */}
      <div className="glass-panel" style={{ borderRadius: '22px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '78vh' }}>
        <button type="button" className="btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => handleNewConversation()}>
          <Plus size={16} /> New Conversation
        </button>

        <div style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.08em', padding: '0 0.25rem' }}>
          Your Private Chats ({conversations.length})
        </div>

        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          {loadingConvs ? (
            <div style={{ padding: '1.5rem', display: 'flex', justifyContent: 'center' }}><div className="spinner" /></div>
          ) : conversations.length === 0 ? (
            <p style={{ fontSize: '0.8rem', color: 'var(--text-3)', padding: '0.5rem' }}>
              No saved chats yet. Ask a question to start!
            </p>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => renamingId !== conv.id && setActiveConvId(conv.id)}
                style={{
                  padding: '0.55rem 0.65rem',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  background: conv.id === activeConvId ? 'var(--violet-soft)' : 'transparent',
                  border: `1px solid ${conv.id === activeConvId ? 'rgba(128,85,246,0.4)' : 'transparent'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.4rem'
                }}
              >
                {renamingId === conv.id ? (
                  <div style={{ display: 'flex', gap: '0.25rem', flex: 1 }} onClick={(e) => e.stopPropagation()}>
                    <input
                      className="form-input"
                      style={{ padding: '0.25rem 0.45rem', fontSize: '0.78rem' }}
                      value={renameText}
                      onChange={(e) => setRenameText(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleRenameSubmit(conv.id)}
                      autoFocus
                    />
                    <button type="button" onClick={() => handleRenameSubmit(conv.id)} style={{ background: 'none', border: 'none', color: 'var(--success)', cursor: 'pointer' }}><Check size={14} /></button>
                    <button type="button" onClick={() => setRenamingId('')} style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer' }}><X size={14} /></button>
                  </div>
                ) : (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0, flex: 1 }}>
                      <MessageSquare size={14} color={conv.id === activeConvId ? 'var(--cyan)' : 'var(--text-3)'} style={{ flexShrink: 0 }} />
                      <span style={{ fontSize: '0.82rem', fontWeight: conv.id === activeConvId ? 700 : 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {conv.title}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '0.2rem' }} onClick={(e) => e.stopPropagation()}>
                      <button type="button" onClick={() => { setRenamingId(conv.id); setRenameText(conv.title); }} style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', padding: '2px' }} title="Rename">
                        <Edit2 size={12} />
                      </button>
                      <button type="button" onClick={() => handleDeleteConversation(conv.id)} style={{ background: 'none', border: 'none', color: 'var(--error)', cursor: 'pointer', padding: '2px' }} title="Delete">
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Right: Main Chat Area */}
      <div className="glass-panel" style={{ borderRadius: '22px', display: 'flex', flexDirection: 'column', maxHeight: '78vh', overflow: 'hidden' }}>
        {/* Header */}
        <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
            <AiOrb3D
              size={38}
              state={
                sending
                  ? 'thinking'
                  : errorMsg
                  ? 'error'
                  : input.trim()
                  ? 'listening'
                  : 'idle'
              }
            />
            <div>
              <h3 style={{ fontSize: '1.02rem', fontWeight: 800 }}>StudyHub AI Tutor</h3>
              <span style={{ fontSize: '0.72rem', color: errorMsg ? 'var(--error)' : 'var(--cyan)', fontWeight: 600 }}>
                {sending
                  ? 'Thinking with Gemini AI…'
                  : errorMsg
                  ? 'Request failed — retry below'
                  : input.trim()
                  ? 'Listening · ready to answer'
                  : 'Powered by Google Gemini · Strictly Private'}
              </span>
            </div>
          </div>

          <button type="button" className="btn-secondary" style={{ fontSize: '0.76rem', padding: '0.4rem 0.75rem' }} onClick={handleClearChat} disabled={messages.length === 0}>
            <Eraser size={13} /> Clear Chat
          </button>
        </div>

        {/* Mode Pills */}
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', padding: '0.65rem 1.15rem', borderBottom: '1px solid var(--border)', background: 'rgba(9,13,26,0.35)' }}>
          {AI_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`category-pill ${mode === m.id ? 'active' : ''}`}
              style={{ fontSize: '0.74rem', padding: '0.32rem 0.78rem' }}
              onClick={() => setMode(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Messages */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          {loadingMsgs ? (
            <div className="empty-state"><div className="spinner" /></div>
          ) : messages.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '1.5rem 0.5rem', gap: '0.85rem' }}>
              <AiOrb3D size={56} />
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800 }}>
                How can I help your studies, {user?.name?.split(' ')[0] || 'Scholar'}?
              </h3>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-2)', maxWidth: '460px' }}>
                Choose a mode above or ask any academic, coding, MCQ, flashcard, or exam prep question.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.55rem', width: '100%', maxWidth: '640px', marginTop: '0.4rem' }}>
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp}
                    type="button"
                    className="btn-secondary"
                    style={{ textAlign: 'left', fontSize: '0.78rem', padding: '0.65rem 0.85rem', justifyContent: 'flex-start' }}
                    onClick={() => handleSend(qp)}
                  >
                    <Sparkles size={13} color="var(--cyan)" style={{ flexShrink: 0 }} /> {qp}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                style={{
                  alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '86%',
                  padding: '0.85rem 1.05rem',
                  borderRadius: msg.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                  background: msg.role === 'user' ? 'var(--grad-primary)' : 'var(--bg-elevated)',
                  border: msg.role === 'user' ? 'none' : '1px solid var(--border)',
                  color: '#F5F7FF'
                }}
              >
                <MessageContent content={msg.content} isUser={msg.role === 'user'} />
                {msg.role === 'assistant' && msg.model_used && (
                  <div style={{ fontSize: '0.66rem', color: 'var(--text-3)', marginTop: '0.45rem' }}>
                    {msg.model_used}
                  </div>
                )}
              </div>
            ))
          )}

          {sending && (
            <div style={{ alignSelf: 'flex-start', padding: '0.75rem 1rem', borderRadius: '16px', background: 'var(--bg-elevated)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.84rem', color: 'var(--cyan)' }}>
              <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px' }} /> Thinking…
            </div>
          )}

          {errorMsg && (
            <div style={{ padding: '0.75rem 1rem', borderRadius: '12px', background: 'var(--error-soft)', border: '1px solid rgba(255,100,124,0.35)', color: 'var(--error)', fontSize: '0.82rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><AlertCircle size={15} /> {errorMsg}</span>
              {failedPrompt && (
                <button type="button" className="btn-secondary" style={{ fontSize: '0.74rem', padding: '0.3rem 0.65rem' }} onClick={() => handleSend(failedPrompt)}>
                  <RotateCcw size={12} /> Retry
                </button>
              )}
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          style={{ padding: '0.85rem 1.15rem', borderTop: '1px solid var(--border)', display: 'flex', gap: '0.6rem', alignItems: 'center' }}
        >
          <input
            className="form-input"
            placeholder="Ask a study question, request code, MCQs, or flashcards..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending}
          />
          <button type="submit" className="btn-primary" disabled={sending || !input.trim()} style={{ height: '44px', padding: '0 1.2rem' }}>
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
};

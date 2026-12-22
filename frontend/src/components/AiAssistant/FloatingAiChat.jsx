import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  MessageCircle, X, Minus, Send, Sparkles,
  RotateCcw, Copy, Check, Maximize2, Minimize2,
  Paperclip, Image as ImageIcon, AlertCircle, FileText, BookOpen,
  Plus, History, Edit2, Trash2, ChevronLeft, CheckCircle2
} from 'lucide-react';
import { sendAiChatStrictAPI } from '../../services/api';
import { useResearch } from '../../context/ResearchContext';

const QUICK_PROMPTS = [
  'Explain Big O notation simply',
  'Detailed notes on DSA topics',
  'Generate 5 practice quiz questions',
  'How to crack coding interviews?',
  'Study flashcards for exams',
];

const UNSUPPORTED_KEYWORDS = ['movie', 'song', 'mp3', 'mp4', 'comic', 'meme', 'wallpaper'];

const WELCOME_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  text: `👋 Hi! I'm **StudyHub AI**, your global educational assistant.

I can help you with:
- 📚 **DSA, Programming & CS Subjects**
- 🧪 **Math, Physics, Engineering & Science**
- 📄 **PDF Intelligence & Document Analysis** (Summaries, Quizzes, Flashcards)
- 💼 **Interview Prep, Resumes & Placement Guidance**
- 📝 **Detailed Study Notes & Exam Preparation**

Attach study notes, PDF files, or ask any question to get started!`,
  time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
};

// ── Markdown Formatter Helper ──────────────────────────────────────────────
const FormatMarkdownText = ({ text, isUser }) => {
  if (!text) return null;
  if (isUser) {
    return <p style={{ fontSize: '0.84rem', color: '#fff', lineHeight: 1.65, margin: 0, whiteSpace: 'pre-line' }}>{text}</p>;
  }

  const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = codeBlockRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', content: text.substring(lastIndex, match.index) });
    }
    parts.push({ type: 'code', lang: match[1] || 'code', content: match[2].trim() });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push({ type: 'text', content: text.substring(lastIndex) });
  }

  return (
    <div style={{ fontSize: '0.84rem', color: '#cbd5e1', lineHeight: 1.65 }}>
      {parts.map((part, idx) => {
        if (part.type === 'code') {
          return (
            <div key={idx} style={{ margin: '0.6rem 0', borderRadius: '10px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)', background: '#0a0c10' }}>
              <div style={{ padding: '0.35rem 0.75rem', background: 'rgba(255,255,255,0.05)', fontSize: '0.68rem', color: '#25C8F5', fontWeight: 800, borderBottom: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'space-between' }}>
                <span>{part.lang.toUpperCase()}</span>
                <span>Code Snippet</span>
              </div>
              <pre style={{ margin: 0, padding: '0.75rem', fontSize: '0.78rem', fontFamily: 'monospace', color: '#38bdf8', overflowX: 'auto' }}>
                <code>{part.content}</code>
              </pre>
            </div>
          );
        }

        const lines = part.content.split('\n');
        return (
          <div key={idx}>
            {lines.map((line, lIdx) => {
              if (line.startsWith('### ')) {
                return (
                  <h4 key={lIdx} style={{ fontSize: '0.95rem', fontWeight: 800, color: '#f8fafc', margin: '0.6rem 0 0.25rem 0', fontFamily: "'Outfit', sans-serif" }}>
                    {line.replace('### ', '')}
                  </h4>
                );
              }
              if (line.startsWith('#### ')) {
                return (
                  <h5 key={lIdx} style={{ fontSize: '0.88rem', fontWeight: 700, color: '#25C8F5', margin: '0.5rem 0 0.2rem 0' }}>
                    {line.replace('#### ', '')}
                  </h5>
                );
              }

              const boldFormatted = line.split(/(\*\*.*?\*\*)/g).map((chunk, cIdx) => {
                if (chunk.startsWith('**') && chunk.endsWith('**')) {
                  return <strong key={cIdx} style={{ color: '#fff', fontWeight: 700 }}>{chunk.slice(2, -2)}</strong>;
                }
                if (chunk.startsWith('`') && chunk.endsWith('`') && chunk.length > 2) {
                  return <code key={cIdx} style={{ background: 'rgba(128, 85, 246,0.15)', color: '#25C8F5', padding: '0.1rem 0.35rem', borderRadius: '4px', fontSize: '0.78rem', fontFamily: 'monospace' }}>{chunk.slice(1, -1)}</code>;
                }
                return chunk;
              });

              return (
                <div key={lIdx} style={{ marginBottom: line.trim() === '' ? '0.35rem' : '0.15rem' }}>
                  {boldFormatted}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};

export const FloatingAiChat = () => {
  const { showToast } = useResearch();
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);

  // Multi-session State (persisted in localStorage)
  const [sessions, setSessions] = useState(() => {
    const saved = localStorage.getItem('studyhub_ai_sessions');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.length > 0) return parsed;
      } catch (e) { }
    }
    return [
      {
        id: 'sess-default',
        title: 'General AI Study Tutor',
        createdAt: new Date().toISOString(),
        messages: [WELCOME_MESSAGE],
        activeDocumentContext: '',
      }
    ];
  });

  const [activeSessionId, setActiveSessionId] = useState(() => sessions[0]?.id || 'sess-default');
  const [editingSessionId, setEditingSessionId] = useState(null);
  const [editingTitleText, setEditingTitleText] = useState('');

  // Active session data lookup
  const activeSession = sessions.find(s => s.id === activeSessionId) || sessions[0] || {
    id: 'sess-default',
    title: 'General AI Study Tutor',
    messages: [WELCOME_MESSAGE],
    activeDocumentContext: '',
  };

  const messages = activeSession.messages || [WELCOME_MESSAGE];
  const activeDocumentContext = activeSession.activeDocumentContext || '';

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [copiedId, setCopiedId] = useState(null);
  const [attachedFile, setAttachedFile] = useState(null);
  const [fileError, setFileError] = useState('');

  // Dragging state
  const [position, setPosition] = useState({ x: null, y: null });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const windowPosStart = useRef({ x: 0, y: 0 });

  const messagesEndRef = useRef(null);
  const chatRef = useRef(null);
  const fileInputRef = useRef(null);

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem('studyhub_ai_sessions', JSON.stringify(sessions));
  }, [sessions]);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (isOpen && !isMinimized && !showHistoryDrawer) {
      scrollToBottom();
    }
  }, [messages, isOpen, isMinimized, showHistoryDrawer, scrollToBottom]);

  // ── Multi-Session Actions ──────────────────────────────────────────────────
  const handleCreateNewChat = () => {
    const newSess = {
      id: 'sess-' + Date.now(),
      title: `Study Session ${sessions.length + 1}`,
      createdAt: new Date().toISOString(),
      messages: [WELCOME_MESSAGE],
      activeDocumentContext: '',
    };
    setSessions(prev => [newSess, ...prev]);
    setActiveSessionId(newSess.id);
    setShowHistoryDrawer(false);
    showToast('New AI Chat session started! ✨', 'success');
  };

  const handleSelectSession = (id) => {
    setActiveSessionId(id);
    setShowHistoryDrawer(false);
  };

  const handleStartRename = (e, session) => {
    e.stopPropagation();
    setEditingSessionId(session.id);
    setEditingTitleText(session.title);
  };

  const handleSaveRename = (e, sessionId) => {
    e.preventDefault();
    if (!editingTitleText.trim()) return;

    setSessions(prev =>
      prev.map(s => s.id === sessionId ? { ...s, title: editingTitleText.trim() } : s)
    );
    setEditingSessionId(null);
    showToast('Chat title updated! 📝', 'success');
  };

  const handleDeleteSession = (e, sessionId) => {
    e.stopPropagation();
    if (sessions.length <= 1) {
      const freshSess = {
        id: 'sess-' + Date.now(),
        title: 'General AI Study Tutor',
        createdAt: new Date().toISOString(),
        messages: [WELCOME_MESSAGE],
        activeDocumentContext: '',
      };
      setSessions([freshSess]);
      setActiveSessionId(freshSess.id);
      showToast('Chat history reset.', 'info');
      return;
    }

    const updated = sessions.filter(s => s.id !== sessionId);
    setSessions(updated);
    if (activeSessionId === sessionId) {
      setActiveSessionId(updated[0].id);
    }
    showToast('Chat session deleted.', 'info');
  };

  // Helper to update messages & context of current active session
  const updateActiveSession = (newMsgsFn, newContextFn) => {
    setSessions(prev =>
      prev.map(s => {
        if (s.id === activeSessionId) {
          const nextMsgs = typeof newMsgsFn === 'function' ? newMsgsFn(s.messages) : (newMsgsFn || s.messages);
          const nextContext = typeof newContextFn === 'function' ? newContextFn(s.activeDocumentContext) : (newContextFn !== undefined ? newContextFn : s.activeDocumentContext);

          // Auto update title from first user prompt if still default
          let updatedTitle = s.title;
          if (s.title.startsWith('Study Session') && nextMsgs.length > 1) {
            const firstUserMsg = nextMsgs.find(m => m.role === 'user');
            if (firstUserMsg) {
              updatedTitle = firstUserMsg.text.slice(0, 26).replace(/\n/g, ' ') + '…';
            }
          }

          return {
            ...s,
            title: updatedTitle,
            messages: nextMsgs,
            activeDocumentContext: nextContext,
            updatedAt: new Date().toISOString(),
          };
        }
        return s;
      })
    );
  };

  // Handle Dragging
  const onMouseDown = (e) => {
    if (isExpanded) return;
    if (e.target.closest('button') || e.target.closest('input')) return;

    setIsDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY };

    const rect = chatRef.current?.getBoundingClientRect();
    if (rect) {
      windowPosStart.current = { x: rect.left, y: rect.top };
    }
  };

  const onMouseMove = useCallback((e) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    setPosition({
      x: Math.max(10, Math.min(window.innerWidth - 420, windowPosStart.current.x + dx)),
      y: Math.max(10, Math.min(window.innerHeight - 60, windowPosStart.current.y + dy)),
    });
  }, [isDragging]);

  const onMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isDragging, onMouseMove, onMouseUp]);

  const toggleOpen = () => {
    if (!isOpen) {
      setIsOpen(true);
      setIsMinimized(false);
      setUnreadCount(0);
    } else {
      setIsOpen(false);
    }
  };

  const toggleMinimize = (e) => {
    e.stopPropagation();
    setIsMinimized((prev) => !prev);
  };

  const toggleExpand = (e) => {
    e.stopPropagation();
    setIsExpanded((prev) => !prev);
    setIsMinimized(false);
    setPosition({ x: null, y: null });
  };

  const copyMessage = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
    showToast('Response copied to clipboard!', 'success');
  };

  // ── Attach File with Text Extraction ────────────────────────────────────
  const handleFileSelect = (file) => {
    if (!file) return;
    setFileError('');

    const fileNameLower = file.name.toLowerCase();
    const isUnsupported = UNSUPPORTED_KEYWORDS.some(kw => fileNameLower.includes(kw));

    if (isUnsupported) {
      setFileError('❌ Rejected: Only educational files (Study Notes, Question Papers, Academic PDFs, Assignments, Coding Docs) are supported.');
      return;
    }

    setAttachedFile(file);

    const reader = new FileReader();
    reader.onload = (e) => {
      const textContent = e.target?.result || '';
      if (typeof textContent === 'string') {
        updateActiveSession(
          undefined,
          prevDoc => {
            const newDocText = `[Attached Document Context: ${file.name}]\n${textContent.slice(0, 8000)}`;
            return prevDoc ? `${prevDoc}\n\n${newDocText}` : newDocText;
          }
        );
        showToast(`Indexed "${file.name}" for PDF Intelligence! 📄`, 'success');
      }
    };

    if (file.type.startsWith('text/') || fileNameLower.endsWith('.txt') || fileNameLower.endsWith('.md') || fileNameLower.endsWith('.csv') || fileNameLower.endsWith('.json') || fileNameLower.endsWith('.py') || fileNameLower.endsWith('.js') || fileNameLower.endsWith('.cpp') || fileNameLower.endsWith('.java')) {
      reader.readAsText(file);
    } else {
      updateActiveSession(
        undefined,
        prevDoc => {
          const docMeta = `[Document Context: ${file.name} (${(file.size / 1024).toFixed(1)} KB)]\nType: Academic Study Document / PDF\nTitle: ${file.name}`;
          return prevDoc ? `${prevDoc}\n\n${docMeta}` : docMeta;
        }
      );
      showToast(`Loaded "${file.name}" for AI document analysis! 📄`, 'success');
    }
  };

  // ── Send Message ──────────────────────────────────────────────────────────
  const sendMessage = async (text) => {
    let prompt = (text || input).trim();
    if (attachedFile) {
      prompt = `[Attached Educational File: ${attachedFile.name}]\n${prompt || 'Please analyze this study document.'}`;
    }
    if (!prompt || isLoading) return;

    setInput('');
    setAttachedFile(null);
    setFileError('');

    const userMsg = {
      id: 'u-' + Date.now(),
      role: 'user',
      text: prompt,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const loadingMsg = {
      id: 'loading-' + Date.now(),
      role: 'assistant',
      text: '',
      loading: true,
      time: '',
    };

    updateActiveSession(prev => [...prev, userMsg, loadingMsg]);
    setIsLoading(true);

    try {
      const history = messages
        .filter(m => !m.loading && m.id !== 'welcome')
        .slice(-10)
        .map(m => ({
          role: m.role === 'user' ? 'user' : 'model',
          text: m.text,
        }));

      const res = await sendAiChatStrictAPI({
        prompt,
        category: 'Study Q&A',
        history,
        documentContext: activeDocumentContext,
      });

      const responseText = res?.data?.response || "I couldn't process that. Please try again!";
      const assistantMsg = {
        id: 'a-' + Date.now(),
        role: 'assistant',
        text: responseText,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      updateActiveSession(prev => prev.map((m) => m.id === loadingMsg.id ? assistantMsg : m));

      if (!isOpen || isMinimized) {
        setUnreadCount((c) => c + 1);
      }
    } catch (err) {
      const errorMsg = {
        id: 'err-' + Date.now(),
        role: 'assistant',
        text: `❌ ${err?.message || 'Unable to reach AI service. Please try again.'}`,
        isError: true,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      updateActiveSession(prev => prev.map((m) => m.id === loadingMsg.id ? errorMsg : m));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };

  // Window styling
  let positionStyle = {};
  if (isExpanded) {
    positionStyle = {
      top: '4vh', left: '4vw', width: '92vw', height: '92vh', right: 'auto', bottom: 'auto', borderRadius: '24px'
    };
  } else if (position.x !== null) {
    positionStyle = {
      left: position.x, top: position.y, right: 'auto', bottom: 'auto',
      width: 'min(420px, calc(100vw - 1.5rem))',
      height: isMinimized ? '60px' : 'min(580px, calc(100vh - 2rem))'
    };
  } else {
    positionStyle = {
      right: '0.75rem', bottom: '0.75rem',
      width: 'min(420px, calc(100vw - 1.5rem))',
      height: isMinimized ? '60px' : 'min(580px, calc(100vh - 2rem))'
    };
  }

  return (
    <>
      {/* ── Floating Toggle Button ── */}
      {!isOpen && (
        <button
          id="ai-chat-toggle"
          onClick={toggleOpen}
          style={{
            position: 'fixed', right: '1.5rem', bottom: '1.5rem', zIndex: 9998,
            width: '58px', height: '58px', borderRadius: '50%',
            background: 'linear-gradient(135deg, #8055F6, #25C8F5)',
            border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 4px 24px rgba(128, 85, 246,0.45), 0 2px 8px rgba(0,0,0,0.3)',
            transition: 'all 0.2s cubic-bezier(0.16,1,0.3,1)',
            animation: 'pulse-glow 3s ease-in-out infinite',
          }}
          title="Open Global AI Assistant"
        >
          <Sparkles size={26} color="#fff" />
          {unreadCount > 0 && (
            <span style={{ position: 'absolute', top: '-4px', right: '-4px', width: '20px', height: '20px', borderRadius: '50%', background: '#10b981', color: '#fff', fontSize: '0.68rem', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--bg-1)' }}>
              {unreadCount}
            </span>
          )}
        </button>
      )}

      {/* ── Floating / Expanded Window ── */}
      {isOpen && (
        <div
          ref={chatRef}
          style={{
            position: 'fixed',
            ...positionStyle,
            zIndex: 9999,
            background: '#0f1117',
            border: '1px solid rgba(255,255,255,0.12)',
            boxShadow: '0 24px 64px rgba(0,0,0,0.85), 0 4px 20px rgba(128, 85, 246,0.25)',
            display: 'flex', flexDirection: 'column',
            overflow: 'hidden',
            borderRadius: isMinimized ? '20px' : (isExpanded ? '24px' : '20px'),
            transition: isDragging ? 'none' : 'all 0.25s cubic-bezier(0.16,1,0.3,1)',
            cursor: isDragging ? 'grabbing' : 'default',
            userSelect: isDragging ? 'none' : 'auto',
          }}
        >
          {/* Header Bar */}
          <div
            onMouseDown={onMouseDown}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '0.85rem 1.1rem',
              background: 'linear-gradient(135deg, rgba(128, 85, 246,0.95), rgba(255,77,109,0.95))',
              borderRadius: isMinimized ? '20px' : '20px 20px 0 0',
              cursor: isExpanded ? 'default' : (isDragging ? 'grabbing' : 'grab'),
              flexShrink: 0,
              userSelect: 'none',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', overflow: 'hidden' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Sparkles size={17} color="#fff" />
              </div>
              <div style={{ overflow: 'hidden' }}>
                <p style={{ fontWeight: 800, fontSize: '0.92rem', color: '#fff', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '170px' }}>
                  {activeSession?.title || 'StudyHub AI Assistant'}
                </p>
                <p style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.85)' }}>
                  {isLoading ? '⏳ Thinking…' : (activeDocumentContext ? '📄 PDF Intelligence Active' : '⚡ Global AI Tutor')}
                </p>
              </div>
            </div>

            {/* Top Action Buttons: New Chat, History Drawer, Expand, Minimize, Close */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexShrink: 0 }}>
              <button onClick={handleCreateNewChat} style={headerBtn} title="Start New Chat Session (+ New Chat)">
                <Plus size={15} color="#fff" />
              </button>
              <button onClick={() => setShowHistoryDrawer(prev => !prev)} style={{ ...headerBtn, background: showHistoryDrawer ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.18)' }} title="View Chat Sessions & History">
                <History size={15} color="#fff" />
              </button>
              <button onClick={toggleExpand} style={headerBtn} title={isExpanded ? 'Restore window' : 'Expand window'}>
                {isExpanded ? <Minimize2 size={14} color="#fff" /> : <Maximize2 size={14} color="#fff" />}
              </button>
              <button onClick={toggleMinimize} style={headerBtn} title={isMinimized ? 'Restore window' : 'Minimize window'}>
                <Minus size={14} color="#fff" />
              </button>
              <button onClick={toggleOpen} style={headerBtn} title="Close window">
                <X size={14} color="#fff" />
              </button>
            </div>
          </div>

          {/* Body (when not minimized) */}
          {!isMinimized && (
            <div style={{ display: 'flex', flex: 1, overflow: 'hidden', position: 'relative' }}>

              {/* ── SESSION HISTORY DRAWER SIDEBAR ── */}
              {showHistoryDrawer && (
                <div
                  style={{
                    position: 'absolute', inset: 0, zIndex: 10,
                    background: '#12151e', display: 'flex', flexDirection: 'column',
                    padding: '1rem', borderRight: '1px solid rgba(255,255,255,0.1)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '0.65rem', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <History size={16} color="#25C8F5" />
                      <span style={{ fontWeight: 800, fontSize: '0.9rem', color: '#fff', fontFamily: "'Outfit', sans-serif" }}>
                        Chat Sessions ({sessions.length})
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      <button
                        type="button"
                        onClick={handleCreateNewChat}
                        style={{ padding: '0.35rem 0.75rem', borderRadius: '8px', background: '#8055F6', color: '#fff', fontWeight: 700, fontSize: '0.75rem', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                      >
                        <Plus size={14} /> New Chat
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowHistoryDrawer(false)}
                        style={{ padding: '0.35rem', borderRadius: '8px', background: 'rgba(255,255,255,0.1)', color: '#fff', border: 'none', cursor: 'pointer' }}
                      >
                        <X size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Sessions List */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', overflowY: 'auto', flex: 1 }}>
                    {sessions.map(sess => {
                      const isSelected = sess.id === activeSessionId;
                      const isEditing = editingSessionId === sess.id;

                      return (
                        <div
                          key={sess.id}
                          onClick={() => handleSelectSession(sess.id)}
                          style={{
                            padding: '0.65rem 0.85rem', borderRadius: '12px',
                            background: isSelected ? 'rgba(128, 85, 246,0.18)' : 'rgba(255,255,255,0.04)',
                            border: isSelected ? '1px solid rgba(128, 85, 246,0.4)' : '1px solid rgba(255,255,255,0.06)',
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            cursor: 'pointer', transition: 'all 0.15s'
                          }}
                        >
                          {isEditing ? (
                            <form onSubmit={(e) => handleSaveRename(e, sess.id)} style={{ display: 'flex', gap: '0.4rem', width: '100%' }} onClick={e => e.stopPropagation()}>
                              <input
                                type="text"
                                className="form-input"
                                value={editingTitleText}
                                onChange={(e) => setEditingTitleText(e.target.value)}
                                style={{ padding: '0.2rem 0.5rem', fontSize: '0.8rem', height: '28px' }}
                                autoFocus
                              />
                              <button type="submit" style={{ padding: '0.2rem 0.5rem', background: '#10b981', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>
                                <Check size={12} />
                              </button>
                            </form>
                          ) : (
                            <>
                              <div style={{ overflow: 'hidden', flex: 1, paddingRight: '0.5rem' }}>
                                <div style={{ fontWeight: isSelected ? 800 : 600, fontSize: '0.83rem', color: isSelected ? '#fff' : '#cbd5e1', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {sess.title}
                                </div>
                                <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.4)', marginTop: '0.1rem' }}>
                                  {sess.messages.length - 1} message{sess.messages.length - 1 !== 1 ? 's' : ''}
                                </div>
                              </div>

                              <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
                                <button
                                  type="button"
                                  onClick={(e) => handleStartRename(e, sess)}
                                  style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', padding: '3px' }}
                                  title="Rename session"
                                >
                                  <Edit2 size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteSession(e, sess.id)}
                                  style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '3px' }}
                                  title="Delete session"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ── MAIN CHAT MESSAGES AREA ── */}
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>

                {/* PDF Context Bar */}
                {activeDocumentContext && (
                  <div style={{ padding: '0.4rem 0.9rem', background: 'rgba(16,185,129,0.12)', borderBottom: '1px solid rgba(16,185,129,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', color: '#10b981', fontWeight: 700 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <FileText size={14} />
                      <span>PDF Document Context Active</span>
                    </div>
                    <button
                      onClick={() => updateActiveSession(undefined, '')}
                      style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', fontSize: '0.72rem' }}
                    >
                      Clear PDF
                    </button>
                  </div>
                )}

                {/* File Error Alert */}
                {fileError && (
                  <div style={{ padding: '0.5rem 0.9rem', background: 'rgba(239,68,68,0.15)', borderBottom: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', fontSize: '0.75rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <AlertCircle size={14} />
                    <span>{fileError}</span>
                  </div>
                )}

                {/* Messages List */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      style={{
                        display: 'flex', flexDirection: 'column',
                        alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start',
                      }}
                    >
                      <div
                        style={{
                          maxWidth: '85%',
                          padding: '0.75rem 1rem',
                          borderRadius: msg.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                          background: msg.role === 'user'
                            ? 'linear-gradient(135deg, #8055F6, #25C8F5)'
                            : (msg.isError ? 'rgba(239,68,68,0.15)' : 'rgba(255,255,255,0.06)'),
                          border: msg.role === 'user'
                            ? 'none'
                            : (msg.isError ? '1px solid rgba(239,68,68,0.3)' : '1px solid rgba(255,255,255,0.08)'),
                          boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                          position: 'relative',
                        }}
                      >
                        {msg.loading ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.2rem 0' }}>
                            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#25C8F5', animation: 'pulse 1s infinite' }} />
                            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#25C8F5', animation: 'pulse 1s infinite 0.2s' }} />
                            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#25C8F5', animation: 'pulse 1s infinite 0.4s' }} />
                            <span style={{ fontSize: '0.78rem', color: '#94a3b8', marginLeft: '0.3rem' }}>Generating explanation…</span>
                          </div>
                        ) : (
                          <>
                            <FormatMarkdownText text={msg.text} isUser={msg.role === 'user'} />
                            {msg.role === 'assistant' && msg.id !== 'welcome' && (
                              <button
                                onClick={() => copyMessage(msg.id, msg.text)}
                                style={{
                                  position: 'absolute', top: '0.4rem', right: '0.4rem',
                                  background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)',
                                  cursor: 'pointer', padding: '2px', borderRadius: '4px'
                                }}
                                title="Copy response"
                              >
                                {copiedId === msg.id ? <Check size={13} color="#10b981" /> : <Copy size={13} />}
                              </button>
                            )}
                          </>
                        )}
                      </div>

                      <span style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.35)', marginTop: '0.2rem', padding: '0 0.25rem' }}>
                        {msg.time}
                      </span>
                    </div>
                  ))}
                  <div ref={messagesEndRef} />
                </div>

                {/* Quick Suggestion Chips */}
                {messages.length <= 2 && (
                  <div style={{ padding: '0 0.85rem 0.5rem 0.85rem', display: 'flex', gap: '0.4rem', overflowX: 'auto' }}>
                    {QUICK_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        onClick={() => sendMessage(prompt)}
                        style={{
                          whiteSpace: 'nowrap', padding: '0.35rem 0.75rem', borderRadius: '99px',
                          background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)',
                          color: '#cbd5e1', fontSize: '0.73rem', fontWeight: 600, cursor: 'pointer',
                          transition: 'all 0.15s'
                        }}
                      >
                        ⚡ {prompt}
                      </button>
                    ))}
                  </div>
                )}

                {/* Attached File Preview Badge */}
                {attachedFile && (
                  <div style={{ padding: '0.35rem 0.85rem', background: 'rgba(128, 85, 246,0.15)', borderTop: '1px solid rgba(128, 85, 246,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', color: '#25C8F5' }}>
                    <span>📄 Attached: {attachedFile.name}</span>
                    <X size={14} style={{ cursor: 'pointer' }} onClick={() => setAttachedFile(null)} />
                  </div>
                )}

                {/* Input Bar */}
                <form
                  onSubmit={handleSubmit}
                  style={{
                    padding: '0.75rem 0.85rem',
                    background: '#161922',
                    borderTop: '1px solid rgba(255,255,255,0.08)',
                    display: 'flex', alignItems: 'center', gap: '0.5rem',
                    flexShrink: 0
                  }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.txt,.md,.doc,.docx,.png,.jpg,.jpeg,.py,.js,.cpp,.java"
                    onChange={(e) => handleFileSelect(e.target.files?.[0])}
                    style={{ display: 'none' }}
                  />

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', padding: '4px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    title="Attach Educational Document / PDF"
                  >
                    <Paperclip size={18} />
                  </button>

                  <input
                    type="text"
                    placeholder="Ask AI Study Tutor..."
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    disabled={isLoading}
                    style={{
                      flex: 1, padding: '0.65rem 0.9rem', borderRadius: '99px',
                      background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)',
                      color: '#fff', fontSize: '0.84rem', outline: 'none'
                    }}
                  />

                  <button
                    type="submit"
                    disabled={isLoading || (!input.trim() && !attachedFile)}
                    style={{
                      width: '38px', height: '38px', borderRadius: '50%',
                      background: input.trim() || attachedFile ? '#8055F6' : 'rgba(255,255,255,0.1)',
                      border: 'none', color: '#fff', cursor: input.trim() || attachedFile ? 'pointer' : 'not-allowed',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      transition: 'all 0.2s', flexShrink: 0
                    }}
                  >
                    <Send size={16} />
                  </button>
                </form>

              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};

const headerBtn = {
  background: 'rgba(255,255,255,0.18)',
  border: 'none',
  borderRadius: '50%',
  width: '26px',
  height: '26px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  transition: 'background 0.15s',
};

import React, { useState, useEffect, useCallback } from 'react';
import { useResearch } from '../../context/ResearchContext';
import {
  fetchRoadmapsAPI, createRoadmapAPI, deleteRoadmapAPI,
  addRoadmapTopicAPI, toggleRoadmapTopicAPI, deleteRoadmapTopicAPI
} from '../../services/api';
import { Compass, Plus, Trash2, Check, X, Calendar } from 'lucide-react';

const TEMPLATES = [
  { title: 'Data Structures & Algorithms', category: 'Core CS', color: '#8055F6', topics: ['Arrays & Strings', 'Linked Lists & Stacks', 'Trees & BST', 'Graphs (BFS/DFS)', 'Dynamic Programming'] },
  { title: 'Full Stack Development', category: 'Web Dev', color: '#25C8F5', topics: ['HTML/CSS & JS ES6', 'React & State Management', 'Node.js & REST APIs', 'SQL & Auth Security', 'Deployment & CI/CD'] },
  { title: 'AI & Machine Learning', category: 'AI/ML', color: '#19C995', topics: ['Python & NumPy/Pandas', 'Supervised Learning', 'Neural Networks', 'NLP & Transformers', 'Model Evaluation'] },
  { title: 'System Design', category: 'Architecture', color: '#F5B94C', topics: ['Scalability & Load Balancing', 'Caching & CDNs', 'Database Sharding', 'Message Queues', 'API Rate Limiting'] }
];

export const SkillRoadmapPage = () => {
  const { showToast } = useResearch();
  const [roadmaps, setRoadmaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [showModal, setShowModal] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Computer Science');
  const [targetDate, setTargetDate] = useState('');
  const [topicsText, setTopicsText] = useState('');
  const [newTopicInputs, setNewTopicInputs] = useState({});

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetchRoadmapsAPI();
      setRoadmaps(res.data || []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    const topics = topicsText.split('\n').map((t) => t.trim()).filter(Boolean);
    try {
      await createRoadmapAPI({ title, category, target_date: targetDate || null, topics });
      showToast('Skill roadmap created!', 'success');
      setShowModal(false); setTitle(''); setTopicsText(''); setTargetDate('');
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleUseTemplate = async (tpl) => {
    try {
      await createRoadmapAPI({ title: tpl.title, category: tpl.category, color: tpl.color, topics: tpl.topics });
      showToast(`Added "${tpl.title}" roadmap!`, 'success');
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleTopic = async (topic) => {
    try {
      await toggleRoadmapTopicAPI(topic.id);
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAddTopic = async (roadmapId) => {
    const val = (newTopicInputs[roadmapId] || '').trim();
    if (!val) return;
    try {
      await addRoadmapTopicAPI(roadmapId, val);
      setNewTopicInputs((p) => ({ ...p, [roadmapId]: '' }));
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div
        className="glass-panel"
        style={{
          padding: '1.5rem 1.75rem', borderRadius: '24px',
          background: 'linear-gradient(135deg, rgba(128,85,246,0.16) 0%, rgba(25,201,149,0.1) 100%)',
          border: '1px solid var(--border-bright)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem'
        }}
      >
        <div>
          <span className="status-badge" style={{ background: 'var(--violet-soft)', color: 'var(--violet-light)', marginBottom: '0.4rem' }}>
            <Compass size={12} /> Personalized Growth
          </span>
          <h2 style={{ fontSize: '1.45rem', fontWeight: 800 }}>Skill Roadmaps</h2>
          <p style={{ color: 'var(--text-2)', fontSize: '0.86rem', marginTop: '0.2rem' }}>
            Break career skills into topics, set target dates, visualize progress, and earn StudyVerse XP as you complete topics.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={17} /> New Roadmap
        </button>
      </div>

      {/* Quick Start Templates */}
      <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ fontSize: '0.76rem', color: 'var(--text-3)', fontWeight: 700 }}>Quick Templates:</span>
        {TEMPLATES.map((tpl) => (
          <button key={tpl.title} type="button" className="category-pill" onClick={() => handleUseTemplate(tpl)}>
            + {tpl.title}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div style={{ padding: '0.85rem 1.1rem', borderRadius: '14px', background: 'var(--error-soft)', color: 'var(--error)', fontSize: '0.85rem', fontWeight: 600 }}>
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="empty-state"><div className="spinner" /></div>
      ) : roadmaps.length === 0 ? (
        <div className="glass-panel empty-state" style={{ borderRadius: '22px' }}>
          <div className="empty-state-icon"><Compass size={30} /></div>
          <h4 style={{ fontWeight: 800 }}>No skill roadmaps yet</h4>
          <p style={{ color: 'var(--text-2)', fontSize: '0.85rem' }}>Pick a quick template above or create your own custom learning roadmap.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1.1rem' }}>
          {roadmaps.map((rm) => {
            const topics = rm.skill_topics || [];
            const done = topics.filter((t) => t.is_completed).length;
            const pct = topics.length ? Math.round((done / topics.length) * 100) : 0;
            const ringCirc = 2 * Math.PI * 22;

            return (
              <div key={rm.id} className="glass-panel card-3d-hover" style={{ padding: '1.35rem', borderRadius: '22px', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                    <svg width="54" height="54" viewBox="0 0 54 54">
                      <circle cx="27" cy="27" r="22" fill="none" stroke="var(--bg-elevated)" strokeWidth="5" />
                      <circle
                        cx="27" cy="27" r="22" fill="none" stroke={rm.color || '#8055F6'} strokeWidth="5"
                        strokeDasharray={ringCirc}
                        strokeDashoffset={ringCirc * (1 - pct / 100)}
                        strokeLinecap="round"
                        transform="rotate(-90 27 27)"
                      />
                      <text x="27" y="31" textAnchor="middle" fill="var(--text-1)" fontSize="11" fontWeight="800">{pct}%</text>
                    </svg>
                    <div>
                      <h3 style={{ fontSize: '1.05rem', fontWeight: 800 }}>{rm.title}</h3>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-3)', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <span>{rm.category}</span>
                        {rm.target_date && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}><Calendar size={11} /> {rm.target_date}</span>}
                      </div>
                    </div>
                  </div>
                  <button type="button" onClick={() => deleteRoadmapAPI(rm.id).then(() => { showToast('Roadmap deleted.', 'info'); loadData(); }).catch((err) => showToast(err.message, 'error'))} style={{ background: 'none', border: 'none', color: 'var(--error)', cursor: 'pointer' }}>
                    <Trash2 size={15} />
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  {topics.map((t) => (
                    <div key={t.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.5rem 0.7rem', borderRadius: '10px', background: t.is_completed ? 'var(--success-soft)' : 'var(--bg-elevated)' }}>
                      <button type="button" onClick={() => handleToggleTopic(t)} style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', background: 'none', border: 'none', color: t.is_completed ? 'var(--text-2)' : 'var(--text-1)', cursor: 'pointer', fontSize: '0.83rem', fontWeight: 600, textAlign: 'left', flex: 1 }}>
                        <span style={{ width: '18px', height: '18px', borderRadius: '6px', background: t.is_completed ? 'var(--success)' : 'transparent', border: t.is_completed ? 'none' : '2px solid var(--text-3)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: '#fff', flexShrink: 0 }}>
                          {t.is_completed && <Check size={12} />}
                        </span>
                        <span style={{ textDecoration: t.is_completed ? 'line-through' : 'none' }}>{t.title}</span>
                      </button>
                      <button type="button" onClick={() => deleteRoadmapTopicAPI(t.id).then(loadData).catch((err) => showToast(err.message, 'error'))} style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer' }}>
                        <X size={13} />
                      </button>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: '0.45rem' }}>
                  <input
                    className="form-input"
                    style={{ padding: '0.45rem 0.7rem', fontSize: '0.8rem' }}
                    placeholder="Add topic..."
                    value={newTopicInputs[rm.id] || ''}
                    onChange={(e) => setNewTopicInputs((p) => ({ ...p, [rm.id]: e.target.value }))}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTopic(rm.id))}
                  />
                  <button type="button" className="btn-cyan" onClick={() => handleAddTopic(rm.id)} style={{ padding: '0.45rem 0.75rem' }}>
                    <Plus size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal-content" style={{ maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Create Skill Roadmap</h3>
              <button type="button" className="close-btn" onClick={() => setShowModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleCreate} className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div>
                <label className="form-label">Skill Name *</label>
                <input className="form-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Cloud Computing (AWS)" required />
              </div>
              <div className="two-col-grid">
                <div>
                  <label className="form-label">Category</label>
                  <input className="form-input" value={category} onChange={(e) => setCategory(e.target.value)} />
                </div>
                <div>
                  <label className="form-label">Target Date</label>
                  <input type="date" className="form-input" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="form-label">Topics (one per line)</label>
                <textarea className="form-textarea" rows={5} value={topicsText} onChange={(e) => setTopicsText(e.target.value)} placeholder={'IAM & Security\nEC2 & Networking\nS3 & Storage\nServerless Lambda'} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                <button type="button" className="btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Create Roadmap</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

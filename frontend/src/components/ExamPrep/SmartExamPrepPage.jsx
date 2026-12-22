import React, { useState, useEffect, useCallback } from 'react';
import { useResearch } from '../../context/ResearchContext';
import {
  fetchExamPrepAPI, generatePracticeQuizAPI, submitQuizAttemptAPI
} from '../../services/api';
import { GraduationCap, Sparkles, AlertTriangle, CheckCircle2, Trophy } from 'lucide-react';

export const SmartExamPrepPage = () => {
  const { showToast } = useResearch();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Quiz builder
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState(5);
  const [generating, setGenerating] = useState(false);

  // Active quiz
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetchExamPrepAPI();
      setAnalytics(res.data);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleGenerateQuiz = async (e) => {
    e.preventDefault();
    if (!subject.trim()) return;
    setGenerating(true);
    setLastResult(null);
    try {
      const res = await generatePracticeQuizAPI({ subject: subject.trim(), topic: topic.trim() || 'Core Concepts', count });
      setActiveQuiz(res.data);
      setAnswers({});
      showToast('Practice quiz ready!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return;
    const answerArr = activeQuiz.questions.map((_, i) => answers[i] ?? -1);
    setSubmitting(true);
    try {
      const res = await submitQuizAttemptAPI({
        subject: activeQuiz.subject,
        topic: activeQuiz.topic,
        questions: activeQuiz.questions,
        answers: answerArr
      });
      setLastResult(res.data);
      setActiveQuiz(null);
      showToast(`Scored ${res.data.score_pct}%! XP awarded in StudyVerse.`, res.data.score_pct >= 60 ? 'success' : 'info');
      loadAnalytics();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="empty-state"><div className="spinner" /></div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div
        className="glass-panel"
        style={{
          padding: '1.5rem 1.75rem', borderRadius: '24px',
          background: 'linear-gradient(135deg, rgba(245,185,76,0.14) 0%, rgba(128,85,246,0.14) 100%)',
          border: '1px solid var(--border-bright)'
        }}
      >
        <span className="status-badge" style={{ background: 'var(--warning-soft)', color: 'var(--warning)', marginBottom: '0.4rem' }}>
          <GraduationCap size={12} /> Adaptive Analytics
        </span>
        <h2 style={{ fontSize: '1.45rem', fontWeight: 800 }}>Smart Exam Preparation</h2>
        <p style={{ color: 'var(--text-2)', fontSize: '0.86rem', marginTop: '0.2rem' }}>
          Take AI-generated practice quizzes, automatically detect weak topics, and target your revision efficiently.
        </p>
      </div>

      {errorMsg && (
        <div style={{ padding: '0.85rem 1.1rem', borderRadius: '14px', background: 'var(--error-soft)', color: 'var(--error)', fontSize: '0.85rem', fontWeight: 600 }}>{errorMsg}</div>
      )}

      {/* Analytics Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.9rem' }}>
        <div className="glass-panel" style={{ padding: '1.15rem', borderRadius: '18px' }}>
          <div style={{ fontSize: '0.73rem', color: 'var(--text-3)', fontWeight: 700, textTransform: 'uppercase' }}>Avg Quiz Score</div>
          <div style={{ fontSize: '1.7rem', fontWeight: 900, color: 'var(--cyan)' }}>{analytics?.overallAverage || 0}%</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.15rem', borderRadius: '18px' }}>
          <div style={{ fontSize: '0.73rem', color: 'var(--text-3)', fontWeight: 700, textTransform: 'uppercase' }}>Quizzes Completed</div>
          <div style={{ fontSize: '1.7rem', fontWeight: 900 }}>{analytics?.attempts?.length || 0}</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.15rem', borderRadius: '18px' }}>
          <div style={{ fontSize: '0.73rem', color: 'var(--text-3)', fontWeight: 700, textTransform: 'uppercase' }}>Weak Topics Flagged</div>
          <div style={{ fontSize: '1.7rem', fontWeight: 900, color: 'var(--error)' }}>{analytics?.weakTopics?.length || 0}</div>
        </div>
      </div>

      {/* Quiz Generator */}
      <form onSubmit={handleGenerateQuiz} className="glass-panel" style={{ padding: '1.25rem', borderRadius: '20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
        <div>
          <label className="form-label">Subject *</label>
          <input className="form-input" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Operating Systems" required />
        </div>
        <div>
          <label className="form-label">Topic / Chapter</label>
          <input className="form-input" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Deadlocks & Scheduling" />
        </div>
        <div>
          <label className="form-label">Questions</label>
          <select className="form-select" value={count} onChange={(e) => setCount(Number(e.target.value))}>
            <option value={3}>3 MCQs</option>
            <option value={5}>5 MCQs</option>
            <option value={8}>8 MCQs</option>
          </select>
        </div>
        <button type="submit" className="btn-primary" disabled={generating} style={{ justifyContent: 'center', height: '44px' }}>
          <Sparkles size={15} /> {generating ? 'Generating…' : 'Start Practice Quiz'}
        </button>
      </form>

      {/* Active Quiz */}
      {activeQuiz && (
        <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '22px', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 800 }}>
            {activeQuiz.subject}: {activeQuiz.topic}
          </h3>
          {activeQuiz.questions.map((q, idx) => (
            <div key={idx} style={{ padding: '1rem', borderRadius: '14px', background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}>
              <div style={{ fontWeight: 700, fontSize: '0.92rem', marginBottom: '0.65rem' }}>
                {idx + 1}. {q.question}
                <span className="status-badge" style={{ marginLeft: '0.5rem', background: 'var(--violet-soft)', color: 'var(--violet-light)' }}>{q.topic}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {q.options.map((opt, oi) => (
                  <label
                    key={oi}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '0.55rem', padding: '0.55rem 0.75rem',
                      borderRadius: '10px', cursor: 'pointer', fontSize: '0.85rem',
                      border: answers[idx] === oi ? '1.5px solid var(--cyan)' : '1px solid var(--border)',
                      background: answers[idx] === oi ? 'var(--cyan-soft)' : 'transparent'
                    }}
                  >
                    <input type="radio" name={`q-${idx}`} checked={answers[idx] === oi} onChange={() => setAnswers((p) => ({ ...p, [idx]: oi }))} style={{ accentColor: 'var(--cyan)' }} />
                    {opt}
                  </label>
                ))}
              </div>
            </div>
          ))}
          <button type="button" className="btn-primary" disabled={submitting} style={{ width: 'fit-content' }} onClick={handleSubmitQuiz}>
            <CheckCircle2 size={16} /> {submitting ? 'Grading…' : 'Submit Quiz & Analyze'}
          </button>
        </div>
      )}

      {lastResult && (
        <div className="glass-panel" style={{ padding: '1.35rem', borderRadius: '20px', borderColor: lastResult.score_pct >= 70 ? 'rgba(25,201,149,0.45)' : 'rgba(245,185,76,0.45)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.5rem' }}>
            <Trophy size={22} color={lastResult.score_pct >= 70 ? 'var(--success)' : 'var(--warning)'} />
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800 }}>
              Latest Result: {lastResult.score_pct}% ({lastResult.correct_answers}/{lastResult.total_questions})
            </h3>
          </div>
          {(lastResult.weak_topics || []).length > 0 ? (
            <p style={{ fontSize: '0.85rem', color: 'var(--text-2)' }}>
              Recommended topics to revise: <strong style={{ color: 'var(--warning)' }}>{lastResult.weak_topics.join(', ')}</strong>
            </p>
          ) : (
            <p style={{ fontSize: '0.85rem', color: 'var(--success)' }}>Perfect mastery! No weak topics detected.</p>
          )}
        </div>
      )}

      {/* Weak Topics & Subject Breakdown */}
      <div className="two-col-grid">
        <div className="glass-panel" style={{ padding: '1.3rem', borderRadius: '20px' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <AlertTriangle size={16} color="var(--warning)" /> Weak Topics Recommended for Revision
          </h3>
          {(!analytics?.weakTopics || analytics.weakTopics.length === 0) ? (
            <p style={{ color: 'var(--text-3)', fontSize: '0.84rem' }}>Complete a practice quiz to detect topics that need extra revision.</p>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
              {analytics.weakTopics.map((wt) => (
                <button
                  key={wt.topic}
                  type="button"
                  className="status-badge"
                  onClick={() => setTopic(wt.topic)}
                  style={{ background: 'var(--error-soft)', color: 'var(--error)', border: '1px solid rgba(255,100,124,0.3)', cursor: 'pointer', padding: '0.35rem 0.7rem' }}
                >
                  {wt.topic} ({wt.count} miss{wt.count === 1 ? '' : 'es'})
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="glass-panel" style={{ padding: '1.3rem', borderRadius: '20px' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '0.8rem' }}>Subject Performance</h3>
          {(!analytics?.subjectBreakdown || analytics.subjectBreakdown.length === 0) ? (
            <p style={{ color: 'var(--text-3)', fontSize: '0.84rem' }}>No subject scores recorded yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              {analytics.subjectBreakdown.map((sb) => (
                <div key={sb.subject}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.25rem' }}>
                    <span>{sb.subject} ({sb.attempts} attempt{sb.attempts === 1 ? '' : 's'})</span>
                    <span style={{ color: sb.averageScore >= 75 ? 'var(--success)' : 'var(--warning)' }}>{sb.averageScore}%</span>
                  </div>
                  <div style={{ height: '7px', borderRadius: '99px', background: 'var(--bg-elevated)', overflow: 'hidden' }}>
                    <div style={{ width: `${sb.averageScore}%`, height: '100%', background: 'var(--grad-primary)' }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

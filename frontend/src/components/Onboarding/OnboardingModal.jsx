import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useResearch } from '../../context/ResearchContext';
import { ModalPortal } from '../Common/ModalPortal';
import { GraduationCap, CheckCircle2, Clock, X } from 'lucide-react';

const STANDARD_OPTIONS = [
  '11th Class', '12th Class',
  'Diploma 1st Year', 'Diploma 2nd Year', 'Diploma 3rd Year',
  'B.Tech 1st Year', 'B.Tech 2nd Year', 'B.Tech 3rd Year', 'B.Tech 4th Year',
];

const COURSE_OPTIONS = ['B.Tech', 'B.Sc', 'B.Com', 'BBA', 'Diploma', 'M.Tech', 'M.Sc', 'Other'];
const BRANCH_OPTIONS = ['Computer Science (CSE)', 'Information Technology (IT)', 'Electronics (ECE)', 'Electrical (EEE)', 'Mechanical', 'Civil', 'Other'];
const SEMESTER_OPTIONS = ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4', 'Sem 5', 'Sem 6', 'Sem 7', 'Sem 8'];
const STUDY_TIME_OPTIONS = ['Morning (6 AM - 12 PM)', 'Afternoon (12 PM - 5 PM)', 'Evening (5 PM - 9 PM)', 'Night (9 PM - 2 AM)'];
const CAREER_OPTIONS = ['Software Engineer', 'Data Scientist / AI Engineer', 'Core Engineer', 'Researcher / Scholar', 'Higher Studies (GATE/GRE)', 'Product Manager'];
const SKILL_LEVEL_OPTIONS = ['Beginner (Starting out)', 'Intermediate (Building projects)', 'Advanced (Exam & placement ready)'];

export const OnboardingModal = () => {
  const { user, completeOnboarding, postponeOnboarding } = useAuth();
  const { showToast } = useResearch();

  const [dismissed, setDismissed] = useState(false);

  // All fields EMPTY by default unless entered by user
  const [collegeName, setCollegeName] = useState(user?.collegeName || '');
  const [course, setCourse] = useState(user?.course || '');
  const [branch, setBranch] = useState(user?.branch || '');
  const [standard, setStandard] = useState(user?.standard || '');
  const [semester, setSemester] = useState(user?.semester || '');
  const [interests, setInterests] = useState(user?.interests?.length ? user.interests.join(', ') : '');
  const [learningGoals, setLearningGoals] = useState(user?.learningGoals || '');
  const [studyTime, setStudyTime] = useState(user?.studyTime || '');
  const [targetCareer, setTargetCareer] = useState(user?.targetCareer || '');
  const [skillLevel, setSkillLevel] = useState(user?.skillLevel || '');

  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!user) return;
    setCollegeName((prev) => prev || user.collegeName || '');
    setCourse((prev) => prev || user.course || '');
    setBranch((prev) => prev || user.branch || '');
    setStandard((prev) => prev || user.standard || '');
    setSemester((prev) => prev || user.semester || '');
    setInterests((prev) => prev || (Array.isArray(user.interests) ? user.interests.join(', ') : ''));
    setLearningGoals((prev) => prev || user.learningGoals || '');
    setStudyTime((prev) => prev || user.studyTime || '');
    setTargetCareer((prev) => prev || user.targetCareer || '');
    setSkillLevel((prev) => prev || user.skillLevel || '');
  }, [user]);

  // Check 24-hour reminder suppression
  const now = Date.now();
  const lastRemindTime = user?.onboardingRemindLaterTimestamp || 0;
  const is24HoursPassed = now - lastRemindTime > 24 * 60 * 60 * 1000;

  // Don't show if user completed onboarding OR if dismissed OR if 24 hours haven't passed since "Remind Me Later"
  if (!user || user.onboardingCompleted || dismissed || (!is24HoursPassed && lastRemindTime > 0)) {
    return null;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Strict Validation: Every single field must be filled manually by the user
    if (!collegeName.trim()) { setError('Please enter your College / University name.'); return; }
    if (!course) { setError('Please select your Course.'); return; }
    if (!branch) { setError('Please select your Branch / Major.'); return; }
    if (!standard) { setError('Please select your Standard / Year.'); return; }
    if (!semester) { setError('Please select your Semester.'); return; }
    if (!interests.trim()) { setError('Please enter your Study Interests.'); return; }
    if (!learningGoals.trim()) { setError('Please enter your Learning Goals.'); return; }
    if (!studyTime) { setError('Please select your Preferred Study Time.'); return; }
    if (!targetCareer) { setError('Please select your Target Career.'); return; }
    if (!skillLevel) { setError('Please select your Skill Level.'); return; }

    setIsSubmitting(true);
    const interestsArr = interests.split(',').map(s => s.trim()).filter(Boolean);

    const res = await completeOnboarding({
      collegeName: collegeName.trim(),
      course,
      branch,
      standard,
      semester,
      interests: interestsArr,
      learningGoals: learningGoals.trim(),
      studyTime,
      targetCareer,
      skillLevel,
    });

    setIsSubmitting(false);
    if (res?.success) {
      showToast('Academic profile completed! Welcome to StudyHub AI 🎓', 'success');
    } else {
      const msg = res?.error || 'Could not save academic profile. Please try again.';
      setError(msg);
      showToast(msg, 'error');
    }
  };

  const handleRemindLater = () => {
    setDismissed(true);
    postponeOnboarding();
    showToast('Onboarding postponed. We will remind you in 24 hours! ⏰', 'info');
  };

  return (
    <ModalPortal>
      <div className="modal-backdrop" style={{ zIndex: 9999 }} onClick={handleRemindLater}>
      <div className="modal-content" style={{ maxWidth: '640px', borderRadius: '24px', maxHeight: '90vh' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header" style={{ borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div style={{ width: '38px', height: '38px', borderRadius: '12px', background: 'var(--red)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
              <GraduationCap size={22} />
            </div>
            <div>
              <h2 className="modal-title font-heading" style={{ fontSize: '1.2rem' }}>Academic Onboarding</h2>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>Personalize your AI study plan & recommendations</p>
            </div>
          </div>
          <button type="button" className="close-btn" onClick={handleRemindLater} title="Remind Me Later">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>

          {error && (
            <div style={{ padding: '0.75rem 1rem', borderRadius: '12px', background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', fontSize: '0.84rem', fontWeight: 600 }}>
              {error}
            </div>
          )}

          {/* College Name */}
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">1. College / University Name *</label>
            <input
              type="text"
              className="form-input"
              placeholder="Enter your College / University name"
              value={collegeName}
              onChange={(e) => setCollegeName(e.target.value)}
              required
            />
          </div>

          {/* Course & Branch */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.9rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">2. Course *</label>
              <select className="form-select" value={course} onChange={(e) => setCourse(e.target.value)} required style={{ backgroundColor: '#1c2030', color: '#f8fafc' }}>
                <option value="" disabled>-- Select Course --</option>
                {COURSE_OPTIONS.map(c => <option key={c} value={c} style={{ backgroundColor: '#1c2030' }}>{c}</option>)}
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">3. Branch / Major *</label>
              <select className="form-select" value={branch} onChange={(e) => setBranch(e.target.value)} required style={{ backgroundColor: '#1c2030', color: '#f8fafc' }}>
                <option value="" disabled>-- Select Branch --</option>
                {BRANCH_OPTIONS.map(b => <option key={b} value={b} style={{ backgroundColor: '#1c2030' }}>{b}</option>)}
              </select>
            </div>
          </div>

          {/* Standard/Year & Semester */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.9rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">4. Standard / Year *</label>
              <select className="form-select" value={standard} onChange={(e) => setStandard(e.target.value)} required style={{ backgroundColor: '#1c2030', color: '#f8fafc' }}>
                <option value="" disabled>-- Select Standard / Year --</option>
                {STANDARD_OPTIONS.map(s => <option key={s} value={s} style={{ backgroundColor: '#1c2030' }}>{s}</option>)}
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">5. Semester *</label>
              <select className="form-select" value={semester} onChange={(e) => setSemester(e.target.value)} required style={{ backgroundColor: '#1c2030', color: '#f8fafc' }}>
                <option value="" disabled>-- Select Semester --</option>
                {SEMESTER_OPTIONS.map(s => <option key={s} value={s} style={{ backgroundColor: '#1c2030' }}>{s}</option>)}
              </select>
            </div>
          </div>

          {/* Study Interests */}
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">6. Study Interests & Topics *</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. DSA, Web Dev, AI/ML, Operating Systems"
              value={interests}
              onChange={(e) => setInterests(e.target.value)}
              required
            />
          </div>

          {/* Learning Goals */}
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">7. Main Learning Goals *</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Campus Placements, Gate Exam 2027"
              value={learningGoals}
              onChange={(e) => setLearningGoals(e.target.value)}
              required
            />
          </div>

          {/* Preferred Study Time & Target Career */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.9rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">8. Preferred Study Time *</label>
              <select className="form-select" value={studyTime} onChange={(e) => setStudyTime(e.target.value)} required style={{ backgroundColor: '#1c2030', color: '#f8fafc' }}>
                <option value="" disabled>-- Select Study Time --</option>
                {STUDY_TIME_OPTIONS.map(t => <option key={t} value={t} style={{ backgroundColor: '#1c2030' }}>{t}</option>)}
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">9. Target Career *</label>
              <select className="form-select" value={targetCareer} onChange={(e) => setTargetCareer(e.target.value)} required style={{ backgroundColor: '#1c2030', color: '#f8fafc' }}>
                <option value="" disabled>-- Select Target Career --</option>
                {CAREER_OPTIONS.map(c => <option key={c} value={c} style={{ backgroundColor: '#1c2030' }}>{c}</option>)}
              </select>
            </div>
          </div>

          {/* Skill Level */}
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">10. Current Skill Level *</label>
            <select className="form-select" value={skillLevel} onChange={(e) => setSkillLevel(e.target.value)} required style={{ backgroundColor: '#1c2030', color: '#f8fafc' }}>
              <option value="" disabled>-- Select Skill Level --</option>
              {SKILL_LEVEL_OPTIONS.map(s => <option key={s} value={s} style={{ backgroundColor: '#1c2030' }}>{s}</option>)}
            </select>
          </div>

          {/* Action buttons */}
          <div style={{ display: 'flex', gap: '0.8rem', marginTop: '0.75rem' }}>
            <button
              type="button"
              onClick={handleRemindLater}
              style={{
                flex: 1, padding: '0.75rem', borderRadius: '12px',
                border: '1px solid var(--border)', background: 'rgba(255,255,255,0.04)',
                color: 'var(--text-2)', fontWeight: 700, fontSize: '0.88rem',
                cursor: 'pointer'
              }}
            >
              <Clock size={16} style={{ display: 'inline', marginRight: '0.4rem', verticalAlign: 'middle' }} />
              Remind Me Later (24h)
            </button>
            <button
              type="submit"
              className="pinterest-btn"
              disabled={isSubmitting}
              style={{ flex: 1.2, justifyContent: 'center', borderRadius: '12px', padding: '0.75rem', fontSize: '0.9rem' }}
            >
              <CheckCircle2 size={18} />
              {isSubmitting ? 'Saving Profile...' : 'Complete Now'}
            </button>
          </div>
        </form>
      </div>
    </div>
    </ModalPortal>
  );
};

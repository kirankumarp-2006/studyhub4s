import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useResearch } from '../../context/ResearchContext';
import { UserAvatar } from '../Common/UserAvatar';
import { AvatarCropModal } from './AvatarCropModal';
import { fetchStudyVerseAPI } from '../../services/api';
import {
  User, Save, Camera, Trash2, Trophy, Flame, Zap
} from 'lucide-react';

const COURSE_OPTIONS = ['B.Tech', 'B.Sc', 'B.Com', 'BBA', 'Diploma', 'M.Tech', 'M.Sc', 'Other'];
const BRANCH_OPTIONS = ['Computer Science (CSE)', 'Information Technology (IT)', 'Electronics (ECE)', 'Electrical (EEE)', 'Mechanical', 'Civil', 'Other'];
const STANDARD_OPTIONS = [
  '11th Class', '12th Class',
  'Diploma 1st Year', 'Diploma 2nd Year', 'Diploma 3rd Year',
  'B.Tech 1st Year', 'B.Tech 2nd Year', 'B.Tech 3rd Year', 'B.Tech 4th Year',
];
const SEMESTER_OPTIONS = ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4', 'Sem 5', 'Sem 6', 'Sem 7', 'Sem 8'];
const STUDY_TIME_OPTIONS = ['Morning (6 AM - 12 PM)', 'Afternoon (12 PM - 5 PM)', 'Evening (5 PM - 9 PM)', 'Night (9 PM - 2 AM)'];
const CAREER_OPTIONS = ['Software Engineer', 'Data Scientist / AI Engineer', 'Core Engineer', 'Researcher / Scholar', 'Higher Studies (GATE/GRE)', 'Product Manager'];
const SKILL_LEVEL_OPTIONS = ['Beginner (Starting out)', 'Intermediate (Building projects)', 'Advanced (Exam & placement ready)'];
const GENDER_OPTIONS = ['Male', 'Female', 'Other'];

export const UserProfile = () => {
  const { user, updateProfile, uploadAvatar, removeAvatar } = useAuth();
  const { showToast } = useResearch();

  const fileInputRef = React.useRef(null);
  const [cropFileUrl, setCropFileUrl] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState({ type: '', text: '' });
  const [verseStats, setVerseStats] = useState(null);

  useEffect(() => {
    fetchStudyVerseAPI()
      .then((res) => setVerseStats(res?.data || null))
      .catch(() => setVerseStats(null));
  }, []);

  const withExistingOption = (options, currentValue) =>
    currentValue && !options.includes(currentValue) ? [currentValue, ...options] : options;

  const handleAvatarFileSelected = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const extOk = /\.(jpe?g|png|webp)$/i.test(file.name || '');
    const mimeOk = !file.type || ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type.toLowerCase());
    if (!extOk || !mimeOk) {
      showToast('Only JPG, JPEG, PNG, and WebP images are supported.', 'error');
      return;
    }
    if (file.size === 0) {
      showToast('Selected image file is empty. Please choose another photo.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Profile picture must be 5 MB or smaller.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (evt) => {
      const dataUrl = evt.target?.result;
      if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
        setCropFileUrl(dataUrl);
      } else {
        showToast('Could not read the selected image file.', 'error');
      }
    };
    reader.onerror = () => {
      showToast('Failed to read the selected image. Please try another file.', 'error');
    };
    reader.readAsDataURL(file);
  };

  const handleAvatarConfirm = async (blob, filename) => {
    setUploadingAvatar(true);
    try {
      await uploadAvatar(blob, filename);
      setCropFileUrl('');
      showToast('Profile picture updated across StudyHub AI!', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to upload profile picture.', 'error');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleAvatarRemove = async () => {
    setUploadingAvatar(true);
    try {
      await removeAvatar();
      showToast('Profile picture removed. Default initials avatar restored.', 'info');
    } catch (err) {
      showToast(err.message || 'Failed to remove profile picture.', 'error');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const [name, setName] = useState(user?.name || '');
  const [email] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [gender, setGender] = useState(user?.gender || 'Male');

  const [collegeName, setCollegeName] = useState(user?.collegeName || '');
  const [course, setCourse] = useState(user?.course || '');
  const [branch, setBranch] = useState(user?.branch || '');
  const [standard, setStandard] = useState(user?.standard || '');
  const [semester, setSemester] = useState(user?.semester || '');

  const [interests, setInterests] = useState(user?.interests?.length ? user.interests.join(', ') : '');
  const [bio, setBio] = useState(user?.bio || '');
  const [isProfileDiscoverable, setIsProfileDiscoverable] = useState(user?.isProfileDiscoverable !== false);
  const [learningGoals, setLearningGoals] = useState(user?.learningGoals || '');
  const [studyTime, setStudyTime] = useState(user?.studyTime || '');
  const [targetCareer, setTargetCareer] = useState(user?.targetCareer || '');
  const [skillLevel, setSkillLevel] = useState(user?.skillLevel || '');

  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
      setGender(user.gender || 'Other');
      setCollegeName(user.collegeName || '');
      setCourse(user.course || '');
      setBranch(user.branch || '');
      setStandard(user.standard || '');
      setSemester(user.semester || '');
      setInterests(Array.isArray(user.interests) ? user.interests.join(', ') : '');
      setBio(user.bio || '');
      setIsProfileDiscoverable(user.isProfileDiscoverable !== false);
      setLearningGoals(user.learningGoals || '');
      setStudyTime(user.studyTime || '');
      setTargetCareer(user.targetCareer || '');
      setSkillLevel(user.skillLevel || '');
    }
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaveFeedback({ type: '', text: '' });

    const cleanName = name.trim();
    if (!cleanName) {
      setSaveFeedback({ type: 'error', text: 'Full Name cannot be empty.' });
      showToast('Full Name cannot be empty.', 'error');
      return;
    }

    setIsSaving(true);
    const interestsArr = interests.split(',').map((i) => i.trim()).filter(Boolean);

    const result = await updateProfile({
      name: cleanName,
      phone: phone.trim(),
      gender,
      bio: bio.trim(),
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
      isProfileDiscoverable
    });

    setIsSaving(false);
    if (result?.profileSaved) {
      setSaveFeedback({ type: 'success', text: 'Profile saved to the database successfully.' });
      showToast('Student profile saved successfully!', 'success');
    } else {
      const msg = result?.error || 'Could not save profile changes to the database.';
      setSaveFeedback({ type: 'error', text: msg });
      showToast(msg, 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '900px' }}>

      {/* Header Banner */}
      <div
        className="glass-panel"
        style={{
          padding: '2rem',
          borderRadius: '24px',
          background: 'linear-gradient(135deg, rgba(128, 85, 246,0.12) 0%, rgba(99,102,241,0.12) 100%)',
          border: '1px solid rgba(128, 85, 246,0.2)',
          display: 'flex',
          alignItems: 'center',
          gap: '1.5rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.65rem' }}>
          <UserAvatar
            src={user?.avatar}
            name={name || user?.name || 'Student'}
            size={96}
            border="3px solid var(--violet)"
            style={{ boxShadow: '0 8px 28px rgba(128, 85, 246, 0.35)' }}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleAvatarFileSelected}
            style={{ display: 'none' }}
          />
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              type="button"
              className="btn-cyan"
              style={{ fontSize: '0.75rem', padding: '0.38rem 0.75rem' }}
              disabled={uploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
            >
              <Camera size={13} /> {user?.avatar ? 'Change Photo' : 'Upload Photo'}
            </button>
            {user?.avatar && (
              <button
                type="button"
                className="btn-danger"
                style={{ fontSize: '0.75rem', padding: '0.38rem 0.65rem' }}
                disabled={uploadingAvatar}
                onClick={handleAvatarRemove}
                title="Remove profile picture"
              >
                <Trash2 size={13} /> Remove
              </button>
            )}
          </div>
          <span style={{ fontSize: '0.68rem', color: 'var(--text-3)' }}>JPG, PNG, WebP · Max 5 MB</span>
        </div>

        {cropFileUrl && (
          <AvatarCropModal
            fileUrl={cropFileUrl}
            isUploading={uploadingAvatar}
            onCancel={() => setCropFileUrl('')}
            onConfirm={handleAvatarConfirm}
          />
        )}
        <div style={{ flex: 1, minWidth: '240px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif" }}>
              {name || 'Student Researcher'}
            </h2>
            <span style={{ fontSize: '0.72rem', padding: '0.2rem 0.6rem', borderRadius: '99px', background: 'rgba(128, 85, 246,0.15)', color: '#25C8F5', fontWeight: 800 }}>
              {gender}
            </span>
          </div>
          <p style={{ color: 'var(--text-2)', fontSize: '0.9rem', marginTop: '0.2rem', fontWeight: 600 }}>
            {standard || 'Student'} · {course || 'Degree'} ({branch || 'General'})
          </p>
          <p style={{ color: 'var(--text-3)', fontSize: '0.82rem', marginTop: '0.15rem' }}>
            🎓 {collegeName || 'College/University'} · ✉️ {email}
          </p>
          {verseStats?.stats && (
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.75rem' }}>
              <span className="status-badge" style={{ background: 'var(--violet-soft)', color: 'var(--violet-light)' }}>
                <Zap size={12} /> Level {verseStats.stats.level} · {verseStats.stats.xp} XP
              </span>
              <span className="status-badge" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
                <Flame size={12} /> {verseStats.stats.current_streak}d Streak
              </span>
              <span className="status-badge" style={{ background: 'var(--cyan-soft)', color: 'var(--cyan)' }}>
                <Trophy size={12} /> {(verseStats.achievements || []).filter((a) => a.unlocked).length} Badges
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Full Academic & Onboarding Profile Edit Form */}
      <form onSubmit={handleSubmit} className="glass-panel" style={{ padding: '2rem', borderRadius: '24px', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

        <h3 style={{ fontSize: '1.2rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.85rem' }}>
          <User size={20} color="var(--red)" /> Student Profile & Academic Details
        </h3>

        {saveFeedback.text && (
          <div
            style={{
              padding: '0.75rem 1rem',
              borderRadius: '12px',
              fontSize: '0.85rem',
              fontWeight: 600,
              background: saveFeedback.type === 'success' ? 'var(--success-soft)' : 'var(--error-soft)',
              color: saveFeedback.type === 'success' ? 'var(--success)' : 'var(--error)',
              border: `1px solid ${saveFeedback.type === 'success' ? 'rgba(25,201,149,0.35)' : 'rgba(255,100,124,0.35)'}`
            }}
          >
            {saveFeedback.text}
          </div>
        )}

        {/* Section 1: Basic Information */}
        <div>
          <h4 style={{ fontSize: '0.92rem', fontWeight: 700, color: '#818cf8', marginBottom: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            1. Personal Details
          </h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Full Name *</label>
              <input type="text" className="form-input" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Email Address (Read-only)</label>
              <input type="email" className="form-input" value={email} disabled style={{ opacity: 0.7, cursor: 'not-allowed' }} />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Phone Number</label>
              <input type="text" className="form-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="e.g. +91 9876543210" />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Gender</label>
              <select className="form-select" value={gender} onChange={(e) => setGender(e.target.value)} style={{ backgroundColor: '#1c2030', color: '#f8fafc' }}>
                {withExistingOption(GENDER_OPTIONS, gender).map(g => <option key={g} value={g} style={{ backgroundColor: '#1c2030' }}>{g}</option>)}
              </select>
            </div>
          </div>
        </div>

        {/* Section 2: Academic Details */}
        <div>
          <h4 style={{ fontSize: '0.92rem', fontWeight: 700, color: '#818cf8', marginBottom: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            2. College & Academic Information
          </h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">College / University Name</label>
              <input type="text" className="form-input" value={collegeName} onChange={(e) => setCollegeName(e.target.value)} placeholder="Enter your college or university" />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Course</label>
              <select className="form-select" value={course} onChange={(e) => setCourse(e.target.value)} style={{ backgroundColor: '#1c2030', color: '#f8fafc' }}>
                <option value="">-- Select Course --</option>
                {withExistingOption(COURSE_OPTIONS, course).map(c => <option key={c} value={c} style={{ backgroundColor: '#1c2030' }}>{c}</option>)}
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Branch / Major</label>
              <select className="form-select" value={branch} onChange={(e) => setBranch(e.target.value)} style={{ backgroundColor: '#1c2030', color: '#f8fafc' }}>
                <option value="">-- Select Branch --</option>
                {withExistingOption(BRANCH_OPTIONS, branch).map(b => <option key={b} value={b} style={{ backgroundColor: '#1c2030' }}>{b}</option>)}
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Standard / Academic Year</label>
              <select className="form-select" value={standard} onChange={(e) => setStandard(e.target.value)} style={{ backgroundColor: '#1c2030', color: '#f8fafc' }}>
                <option value="">-- Select Year --</option>
                {withExistingOption(STANDARD_OPTIONS, standard).map(s => <option key={s} value={s} style={{ backgroundColor: '#1c2030' }}>{s}</option>)}
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Current Semester</label>
              <select className="form-select" value={semester} onChange={(e) => setSemester(e.target.value)} style={{ backgroundColor: '#1c2030', color: '#f8fafc' }}>
                <option value="">-- Select Semester --</option>
                {withExistingOption(SEMESTER_OPTIONS, semester).map(s => <option key={s} value={s} style={{ backgroundColor: '#1c2030' }}>{s}</option>)}
              </select>
            </div>
          </div>
        </div>

        {/* Section 3: Learning Preferences & Career */}
        <div>
          <h4 style={{ fontSize: '0.92rem', fontWeight: 700, color: '#818cf8', marginBottom: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            3. Learning Preferences & Goals
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Public Bio (Visible to peers)</label>
              <textarea className="form-textarea" rows={2} style={{ minHeight: '72px' }} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell classmates what you are studying or working on..." />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Study Interests & Focus Topics (Comma-separated)</label>
              <input type="text" className="form-input" value={interests} onChange={(e) => setInterests(e.target.value)} placeholder="e.g. DSA, Web Dev, Operating Systems, Machine Learning" />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.86rem', color: 'var(--text-2)', cursor: 'pointer', padding: '0.5rem 0' }}>
              <input
                type="checkbox"
                checked={isProfileDiscoverable}
                onChange={(e) => setIsProfileDiscoverable(e.target.checked)}
                style={{ width: '17px', height: '17px', accentColor: 'var(--red)' }}
              />
              <span>Allow other registered students to find my academic profile (phone number is never shared)</span>
            </label>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Main Learning & Exam Goals</label>
              <input type="text" className="form-input" value={learningGoals} onChange={(e) => setLearningGoals(e.target.value)} placeholder="e.g. Campus Placements & GATE Exam 2027" />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Preferred Study Time</label>
                <select className="form-select" value={studyTime} onChange={(e) => setStudyTime(e.target.value)} style={{ backgroundColor: '#1c2030', color: '#f8fafc' }}>
                  <option value="">-- Select Study Time --</option>
                  {withExistingOption(STUDY_TIME_OPTIONS, studyTime).map(t => <option key={t} value={t} style={{ backgroundColor: '#1c2030' }}>{t}</option>)}
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Target Career Goal</label>
                <select className="form-select" value={targetCareer} onChange={(e) => setTargetCareer(e.target.value)} style={{ backgroundColor: '#1c2030', color: '#f8fafc' }}>
                  <option value="">-- Select Goal --</option>
                  {withExistingOption(CAREER_OPTIONS, targetCareer).map(c => <option key={c} value={c} style={{ backgroundColor: '#1c2030' }}>{c}</option>)}
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Current Skill Level</label>
                <select className="form-select" value={skillLevel} onChange={(e) => setSkillLevel(e.target.value)} style={{ backgroundColor: '#1c2030', color: '#f8fafc' }}>
                  <option value="">-- Select Skill Level --</option>
                  {withExistingOption(SKILL_LEVEL_OPTIONS, skillLevel).map(s => <option key={s} value={s} style={{ backgroundColor: '#1c2030' }}>{s}</option>)}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
          <button
            type="submit"
            className="pinterest-btn"
            disabled={isSaving}
            style={{ borderRadius: '12px', padding: '0.75rem 2rem', fontSize: '0.92rem' }}
          >
            <Save size={18} />
            <span>{isSaving ? 'Saving Profile...' : 'Save Profile Changes'}</span>
          </button>
        </div>

      </form>
    </div>
  );
};

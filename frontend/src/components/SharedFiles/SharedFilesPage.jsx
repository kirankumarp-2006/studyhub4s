import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useResearch } from '../../context/ResearchContext';
import { UserAvatar } from '../Common/UserAvatar';
import {
  uploadAcademicFileAPI,
  fetchMyAcademicFilesAPI,
  fetchSharedWithMeAPI,
  getSignedFileAccessAPI,
  updateFileSharingAPI,
  revokeFileShareAPI,
  toggleFavoriteFileAPI,
  deleteAcademicFileAPI,
  fetchFriendsAPI,
  formatBytes
} from '../../services/api';
import {
  Upload, Lock, Users, UserCheck, Search, Eye, Download,
  Trash2, Share2, Star, FileText, X, ShieldCheck, FolderOpen, FileImage
} from 'lucide-react';

const FILE_CATEGORIES = [
  'All',
  'Class Notes',
  'Previous Papers',
  'Assignment Solutions',
  'Study Material',
  'Project Documents',
  'Research'
];

const VISIBILITY_META = {
  private: { label: 'Private', icon: Lock, color: '#94a3b8', bg: 'rgba(148,163,184,0.14)' },
  selected: { label: 'Selected Friends', icon: UserCheck, color: '#f59e0b', bg: 'rgba(245,158,11,0.15)' },
  friends: { label: 'All Friends', icon: Users, color: '#10b981', bg: 'rgba(16,185,129,0.15)' }
};

export const SharedFilesPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast, refreshNotifications } = useResearch();

  const initialTab = searchParams.get('tab') || 'shared-with-me';
  const ownerFilterParam = searchParams.get('owner') || '';

  const [activeTab, setActiveTab] = useState(
    ['shared-with-me', 'shared-by-me', 'favorites'].includes(initialTab) ? initialTab : 'shared-with-me'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedType, setSelectedType] = useState('All');

  const [sharedWithMe, setSharedWithMe] = useState([]);
  const [myFiles, setMyFiles] = useState([]);
  const [friends, setFriends] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Upload modal
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadDesc, setUploadDesc] = useState('');
  const [uploadCategory, setUploadCategory] = useState('Class Notes');
  const [uploadSubject, setUploadSubject] = useState('');
  const [uploadVisibility, setUploadVisibility] = useState('private');
  const [uploadRecipients, setUploadRecipients] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);

  // Manage Sharing Modal
  const [managingFile, setManagingFile] = useState(null);
  const [editVisibility, setEditVisibility] = useState('private');
  const [editRecipients, setEditRecipients] = useState([]);
  const [isSavingShare, setIsSavingShare] = useState(false);

  // Secure Preview Modal
  const [previewData, setPreviewData] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [friendsRes, receivedRes, mineRes] = await Promise.all([
        fetchFriendsAPI(),
        fetchSharedWithMeAPI({
          category: selectedCategory,
          fileType: selectedType,
          ownerId: ownerFilterParam || undefined,
          q: searchQuery
        }),
        fetchMyAcademicFilesAPI({
          category: selectedCategory,
          q: searchQuery,
          favorites: activeTab === 'favorites'
        })
      ]);
      setFriends(friendsRes.data || []);
      setSharedWithMe(receivedRes.data || []);
      setMyFiles(mineRes.data || []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, selectedType, ownerFilterParam, searchQuery, activeTab]);

  useEffect(() => {
    const timer = setTimeout(loadData, 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  const changeTab = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const toggleRecipient = (list, setList, uid) => {
    setList(list.includes(uid) ? list.filter((id) => id !== uid) : [...list, uid]);
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!uploadFile) {
      showToast('Please choose a file to upload.', 'error');
      return;
    }
    if (uploadVisibility === 'selected' && uploadRecipients.length === 0) {
      showToast('Select at least one friend or change visibility to Private / All Friends.', 'error');
      return;
    }

    setIsUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', uploadFile);
      fd.append('title', uploadTitle.trim() || uploadFile.name);
      fd.append('description', uploadDesc.trim());
      fd.append('category', uploadCategory);
      fd.append('subject', uploadSubject.trim() || uploadCategory);
      fd.append('visibility', uploadVisibility);
      fd.append('recipientIds', JSON.stringify(uploadVisibility === 'selected' ? uploadRecipients : []));

      await uploadAcademicFileAPI(fd);
      showToast('Academic file uploaded securely!', 'success');
      setShowUploadModal(false);
      setUploadFile(null);
      setUploadTitle('');
      setUploadDesc('');
      setUploadSubject('');
      setUploadVisibility('private');
      setUploadRecipients([]);
      changeTab('shared-by-me');
      loadData();
      refreshNotifications();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const openManageSharing = (file) => {
    setManagingFile(file);
    setEditVisibility(file.visibility || 'private');
    setEditRecipients((file.file_shares || []).map((s) => s.shared_with_user_id));
  };

  const handleSaveSharing = async () => {
    if (!managingFile) return;
    if (editVisibility === 'selected' && editRecipients.length === 0) {
      showToast('Select at least one accepted friend, or switch visibility to Private.', 'error');
      return;
    }
    setIsSavingShare(true);
    try {
      await updateFileSharingAPI(managingFile.id, editVisibility, editRecipients);
      showToast('Sharing permissions updated!', 'success');
      setManagingFile(null);
      loadData();
      refreshNotifications();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setIsSavingShare(false);
    }
  };

  const handleRevokeOne = async (fileId, targetUserId, targetName) => {
    try {
      await revokeFileShareAPI(fileId, targetUserId);
      showToast(`Revoked ${targetName}'s access immediately.`, 'info');
      loadData();
      refreshNotifications();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleFavorite = async (fileId) => {
    try {
      await toggleFavoriteFileAPI(fileId);
      setMyFiles((prev) =>
        prev.map((f) => (f.id === fileId ? { ...f, is_favorite: !f.is_favorite } : f))
      );
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async (file) => {
    try {
      await deleteAcademicFileAPI(file.id);
      showToast(`Deleted "${file.title}".`, 'info');
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handlePreview = async (file) => {
    setPreviewLoading(true);
    setPreviewData({ file, signedUrl: null });
    try {
      const res = await getSignedFileAccessAPI(file.id, false);
      setPreviewData({ file: res.data.file, signedUrl: res.data.signedUrl });
    } catch (err) {
      setPreviewData(null);
      showToast(err.message, 'error');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDownload = async (fileId) => {
    try {
      const res = await getSignedFileAccessAPI(fileId, true);
      window.open(res.data.signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const displayedOwnFiles = activeTab === 'favorites'
    ? myFiles.filter((f) => f.is_favorite)
    : myFiles;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header Banner */}
      <div
        className="glass-panel"
        style={{
          padding: '1.5rem 1.75rem',
          borderRadius: '24px',
          background: 'linear-gradient(135deg, rgba(14,165,233,0.14) 0%, rgba(16,185,129,0.1) 100%)',
          border: '1px solid rgba(14,165,233,0.28)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem'
        }}
      >
        <div>
          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#0ea5e9', textTransform: 'uppercase', letterSpacing: '1px', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <ShieldCheck size={14} /> RLS-Protected Private Storage
          </span>
          <h2 style={{ fontSize: '1.45rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginTop: '0.2rem' }}>
            Secure Academic File Sharing
          </h2>
          <p style={{ color: 'var(--text-2)', fontSize: '0.86rem', marginTop: '0.25rem' }}>
            Files are private by default and accessed only through short-lived signed URLs after verifying friendships.
          </p>
        </div>

        <button
          type="button"
          className="pinterest-btn"
          style={{ borderRadius: '12px' }}
          onClick={() => setShowUploadModal(true)}
        >
          <Upload size={17} /> Upload & Share File
        </button>
      </div>

      {/* Tabs + Owner Filter Reset */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`category-pill ${activeTab === 'shared-with-me' ? 'active' : ''}`}
            onClick={() => changeTab('shared-with-me')}
          >
            <FolderOpen size={15} /> Shared With Me ({sharedWithMe.length})
          </button>
          <button
            type="button"
            className={`category-pill ${activeTab === 'shared-by-me' ? 'active' : ''}`}
            onClick={() => changeTab('shared-by-me')}
          >
            <Share2 size={15} /> Shared By Me / My Files ({myFiles.length})
          </button>
          <button
            type="button"
            className={`category-pill ${activeTab === 'favorites' ? 'active' : ''}`}
            onClick={() => changeTab('favorites')}
          >
            <Star size={15} /> Favourites
          </button>
        </div>

        {ownerFilterParam && (
          <button
            type="button"
            className="btn-secondary"
            style={{ fontSize: '0.78rem', padding: '0.4rem 0.8rem' }}
            onClick={() => setSearchParams({ tab: 'shared-with-me' })}
          >
            <X size={14} /> Clear friend filter
          </button>
        )}
      </div>

      {/* Search & Filters */}
      <div className="glass-panel" style={{ padding: '1rem', borderRadius: '18px', display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <Search size={16} style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} />
          <input
            type="search"
            className="form-input"
            placeholder="Search files by title, subject, category, or owner..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingLeft: '2.6rem', paddingTop: '0.6rem', paddingBottom: '0.6rem', borderRadius: '12px' }}
          />
        </div>
        <select
          className="form-select"
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          style={{ width: 'auto', minWidth: '170px', paddingTop: '0.6rem', paddingBottom: '0.6rem', borderRadius: '12px' }}
        >
          {FILE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {activeTab === 'shared-with-me' && (
          <select
            className="form-select"
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            style={{ width: 'auto', minWidth: '130px', paddingTop: '0.6rem', paddingBottom: '0.6rem', borderRadius: '12px' }}
          >
            <option value="All">All Types</option>
            <option value="pdf">PDF</option>
            <option value="doc">DOC / DOCX</option>
            <option value="ppt">PPT / PPTX</option>
            <option value="sheet">Excel / CSV</option>
            <option value="image">Images</option>
            <option value="text">Text / MD</option>
          </select>
        )}
      </div>

      {errorMsg && (
        <div style={{ padding: '0.85rem 1.1rem', borderRadius: '14px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', fontSize: '0.85rem', fontWeight: 600 }}>
          {errorMsg}
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="empty-state"><div className="spinner" /><p style={{ color: 'var(--text-2)', fontSize: '0.86rem' }}>Loading files…</p></div>
      ) : activeTab === 'shared-with-me' ? (
        sharedWithMe.length === 0 ? (
          <div className="glass-panel empty-state" style={{ borderRadius: '20px' }}>
            <div className="empty-state-icon"><FolderOpen size={30} /></div>
            <h4 style={{ fontWeight: 800 }}>No files shared with you yet</h4>
            <p style={{ color: 'var(--text-2)', fontSize: '0.85rem', maxWidth: '360px' }}>
              Files that your accepted friends share with you (or with all friends) will appear here securely.
            </p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem' }}>
            {sharedWithMe.map((file) => (
              <div key={file.id} className="glass-panel card-3d-hover" style={{ padding: '1.25rem', borderRadius: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
                    <span className="status-badge" style={{ background: 'rgba(14,165,233,0.14)', color: '#0ea5e9' }}>
                      {file.file_type === 'image' ? <FileImage size={12} /> : <FileText size={12} />}
                      {file.file_type.toUpperCase()} · {formatBytes(file.file_size_bytes)}
                    </span>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-3)' }}>
                      {new Date(file.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <h4 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '0.25rem' }}>{file.title}</h4>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-2)' }}>
                    {file.category} {file.subject ? `· ${file.subject}` : ''}
                  </p>
                  {file.description && (
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-3)', marginTop: '0.45rem', lineHeight: 1.5 }}>
                      {file.description}
                    </p>
                  )}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.75rem', padding: '0.45rem 0.65rem', borderRadius: '10px', background: 'rgba(255,255,255,0.03)' }}>
                    <UserAvatar src={file.owner?.avatar} name={file.owner?.name || 'Friend'} size={24} border="1px solid var(--border-bright)" />
                    <span style={{ fontSize: '0.76rem', color: 'var(--text-2)', fontWeight: 600 }}>
                      Shared by {file.owner?.name || 'Friend'}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border)' }}>
                  <button type="button" className="btn-secondary" style={{ flex: 1, justifyContent: 'center' }} onClick={() => handlePreview(file)}>
                    <Eye size={14} /> Preview
                  </button>
                  <button type="button" className="pinterest-btn" style={{ flex: 1, justifyContent: 'center', borderRadius: '10px', padding: '0.5rem' }} onClick={() => handleDownload(file.id)}>
                    <Download size={14} /> Download
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : displayedOwnFiles.length === 0 ? (
        <div className="glass-panel empty-state" style={{ borderRadius: '20px' }}>
          <div className="empty-state-icon"><Upload size={30} /></div>
          <h4 style={{ fontWeight: 800 }}>
            {activeTab === 'favorites' ? 'No favourite files yet' : 'No academic files uploaded yet'}
          </h4>
          <p style={{ color: 'var(--text-2)', fontSize: '0.85rem', maxWidth: '340px' }}>
            Upload class notes, PDFs, assignment solutions, or question papers and control exactly who can access them.
          </p>
          <button type="button" className="pinterest-btn" style={{ borderRadius: '12px' }} onClick={() => setShowUploadModal(true)}>
            <Upload size={16} /> Upload First File
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1rem' }}>
          {displayedOwnFiles.map((file) => {
            const vMeta = VISIBILITY_META[file.visibility] || VISIBILITY_META.private;
            const VIcon = vMeta.icon;
            const shares = file.file_shares || [];
            return (
              <div key={file.id} className="glass-panel card-3d-hover" style={{ padding: '1.25rem', borderRadius: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.6rem' }}>
                    <span className="status-badge" style={{ background: vMeta.bg, color: vMeta.color }}>
                      <VIcon size={12} /> {vMeta.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(file.id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: file.is_favorite ? '#f59e0b' : 'var(--text-3)' }}
                      title="Toggle Favourite"
                    >
                      <Star size={17} fill={file.is_favorite ? '#f59e0b' : 'none'} />
                    </button>
                  </div>

                  <h4 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '0.25rem' }}>{file.title}</h4>
                  <p style={{ fontSize: '0.76rem', color: 'var(--text-3)' }}>
                    {file.file_type.toUpperCase()} · {formatBytes(file.file_size_bytes)} · {file.category} · {new Date(file.created_at).toLocaleDateString()}
                  </p>

                  {file.visibility === 'selected' && shares.length > 0 && (
                    <div style={{ marginTop: '0.75rem' }}>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-3)', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.35rem' }}>
                        Shared with ({shares.length})
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                        {shares.map((s) => (
                          <span
                            key={s.id}
                            style={{
                              display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                              fontSize: '0.72rem', padding: '0.2rem 0.55rem', borderRadius: '99px',
                              background: 'rgba(255,255,255,0.06)', border: '1px solid var(--border)'
                            }}
                          >
                            {s.recipient?.name || 'Friend'}
                            <button
                              type="button"
                              onClick={() => handleRevokeOne(file.id, s.shared_with_user_id, s.recipient?.name || 'friend')}
                              style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: 0, display: 'flex' }}
                              title="Revoke access"
                            >
                              <X size={12} />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', paddingTop: '0.75rem', borderTop: '1px solid var(--border)' }}>
                  <button type="button" className="btn-secondary" style={{ fontSize: '0.76rem', padding: '0.42rem 0.7rem' }} onClick={() => handlePreview(file)}>
                    <Eye size={13} /> View
                  </button>
                  <button type="button" className="btn-secondary" style={{ fontSize: '0.76rem', padding: '0.42rem 0.7rem' }} onClick={() => handleDownload(file.id)}>
                    <Download size={13} />
                  </button>
                  <button type="button" className="pinterest-btn" style={{ flex: 1, justifyContent: 'center', fontSize: '0.78rem', padding: '0.42rem 0.75rem', borderRadius: '10px' }} onClick={() => openManageSharing(file)}>
                    <Share2 size={13} /> Manage Access
                  </button>
                  <button type="button" className="btn-danger" style={{ padding: '0.42rem 0.6rem' }} onClick={() => handleDelete(file)} title="Delete file">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── UPLOAD MODAL ── */}
      {showUploadModal && (
        <div className="modal-backdrop" onClick={() => setShowUploadModal(false)}>
          <div className="modal-content" style={{ maxWidth: '560px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Upload & Share Academic File</h3>
              <button type="button" className="close-btn" onClick={() => setShowUploadModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleUploadSubmit} className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div
                className="dropzone"
                style={{ padding: '1.35rem' }}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.txt,.md,.zip,.jpg,.jpeg,.png,.webp"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) {
                      setUploadFile(f);
                      if (!uploadTitle) setUploadTitle(f.name.replace(/\.[^.]+$/, ''));
                    }
                  }}
                />
                <Upload size={26} color="var(--red)" style={{ marginBottom: '0.4rem' }} />
                <p style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                  {uploadFile ? `${uploadFile.name} (${formatBytes(uploadFile.size)})` : 'Click to select PDF, DOC, PPT, Excel, ZIP, or Image (max 25 MB)'}
                </p>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Resource Title *</label>
                <input className="form-input" value={uploadTitle} onChange={(e) => setUploadTitle(e.target.value)} placeholder="e.g. DBMS Unit 3 Previous Year Papers" required />
              </div>

              <div className="two-col-grid">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Category</label>
                  <select className="form-select" value={uploadCategory} onChange={(e) => setUploadCategory(e.target.value)}>
                    {FILE_CATEGORIES.filter((c) => c !== 'All').map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Subject / Course</label>
                  <input className="form-input" value={uploadSubject} onChange={(e) => setUploadSubject(e.target.value)} placeholder="e.g. Operating Systems" />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Description (optional)</label>
                <textarea className="form-textarea" rows={2} style={{ minHeight: '64px' }} value={uploadDesc} onChange={(e) => setUploadDesc(e.target.value)} placeholder="Short notes about this file..." />
              </div>

              {/* Privacy Selector */}
              <div>
                <label className="form-label">Privacy & Sharing Setting</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
                  {[
                    { id: 'private', label: 'Private', icon: Lock },
                    { id: 'selected', label: 'Selected', icon: UserCheck },
                    { id: 'friends', label: 'All Friends', icon: Users }
                  ].map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setUploadVisibility(id)}
                      style={{
                        padding: '0.65rem 0.5rem', borderRadius: '12px', cursor: 'pointer',
                        border: uploadVisibility === id ? '1.5px solid var(--red)' : '1px solid var(--border)',
                        background: uploadVisibility === id ? 'var(--red-light)' : 'rgba(255,255,255,0.03)',
                        color: uploadVisibility === id ? 'var(--text-1)' : 'var(--text-2)',
                        fontWeight: 700, fontSize: '0.8rem',
                        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem'
                      }}
                    >
                      <Icon size={16} />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {uploadVisibility === 'selected' && (
                <div style={{ padding: '0.85rem', borderRadius: '14px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.5rem' }}>
                    Choose accepted friends ({uploadRecipients.length} selected)
                  </div>
                  {friends.length === 0 ? (
                    <p style={{ fontSize: '0.78rem', color: 'var(--text-3)' }}>
                      You have no accepted friends yet. Connect with students first or upload as Private.
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: '140px', overflowY: 'auto' }}>
                      {friends.map((fr) => (
                        <label key={fr.id} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.83rem', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={uploadRecipients.includes(fr.id)}
                            onChange={() => toggleRecipient(uploadRecipients, setUploadRecipients, fr.id)}
                            style={{ accentColor: 'var(--red)' }}
                          />
                          <span>{fr.name}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {isUploading && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <span style={{ fontSize: '0.76rem', color: 'var(--cyan)', fontWeight: 600 }}>
                    Encrypting & uploading to secure storage…
                  </span>
                  <div className="upload-progress-bar"><span /></div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                <button type="button" className="btn-secondary" disabled={isUploading} onClick={() => setShowUploadModal(false)}>Cancel</button>
                <button type="submit" className="pinterest-btn" disabled={isUploading} style={{ borderRadius: '12px' }}>
                  <Upload size={16} /> {isUploading ? 'Uploading securely…' : 'Upload File'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MANAGE SHARING MODAL ── */}
      {managingFile && (
        <div className="modal-backdrop" onClick={() => setManagingFile(null)}>
          <div className="modal-content" style={{ maxWidth: '500px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Manage Access</h3>
              <button type="button" className="close-btn" onClick={() => setManagingFile(null)}><X size={18} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ fontSize: '0.88rem', color: 'var(--text-2)' }}>
                File: <strong>{managingFile.title}</strong>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
                {[
                  { id: 'private', label: 'Private', icon: Lock },
                  { id: 'selected', label: 'Selected', icon: UserCheck },
                  { id: 'friends', label: 'All Friends', icon: Users }
                ].map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setEditVisibility(id)}
                    style={{
                      padding: '0.65rem 0.5rem', borderRadius: '12px', cursor: 'pointer',
                      border: editVisibility === id ? '1.5px solid var(--red)' : '1px solid var(--border)',
                      background: editVisibility === id ? 'var(--red-light)' : 'rgba(255,255,255,0.03)',
                      color: 'var(--text-1)', fontWeight: 700, fontSize: '0.8rem',
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem'
                    }}
                  >
                    <Icon size={16} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {editVisibility === 'selected' && (
                <div style={{ padding: '0.85rem', borderRadius: '14px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.5rem' }}>
                    Select accepted friends ({editRecipients.length} selected)
                  </div>
                  {friends.length === 0 ? (
                    <p style={{ fontSize: '0.78rem', color: 'var(--text-3)' }}>No accepted friends available.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: '170px', overflowY: 'auto' }}>
                      {friends.map((fr) => (
                        <label key={fr.id} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.84rem', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={editRecipients.includes(fr.id)}
                            onChange={() => toggleRecipient(editRecipients, setEditRecipients, fr.id)}
                            style={{ accentColor: 'var(--red)' }}
                          />
                          <span>{fr.name}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                <button type="button" className="btn-secondary" onClick={() => setManagingFile(null)}>Cancel</button>
                <button type="button" className="pinterest-btn" disabled={isSavingShare} style={{ borderRadius: '12px' }} onClick={handleSaveSharing}>
                  {isSavingShare ? 'Saving…' : 'Save Permissions'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── SECURE PREVIEW MODAL ── */}
      {previewData && (
        <div className="modal-backdrop" onClick={() => setPreviewData(null)}>
          <div className="modal-content" style={{ maxWidth: '900px', width: '95%' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">{previewData.file.title}</h3>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>
                  Short-lived secure link (expires in 2 minutes)
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <button
                  type="button"
                  className="pinterest-btn"
                  style={{ padding: '0.45rem 0.9rem', fontSize: '0.8rem', borderRadius: '10px' }}
                  onClick={() => handleDownload(previewData.file.id)}
                >
                  <Download size={14} /> Download
                </button>
                <button type="button" className="close-btn" onClick={() => setPreviewData(null)}><X size={18} /></button>
              </div>
            </div>
            <div className="modal-body" style={{ minHeight: '360px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {previewLoading ? (
                <div className="spinner" />
              ) : !previewData.signedUrl ? (
                <p style={{ color: 'var(--text-3)' }}>Unable to generate preview URL.</p>
              ) : previewData.file.file_type === 'image' ? (
                <img src={previewData.signedUrl} alt={previewData.file.title} style={{ maxWidth: '100%', maxHeight: '65vh', borderRadius: '12px', objectFit: 'contain' }} />
              ) : previewData.file.file_type === 'pdf' ? (
                <iframe
                  src={previewData.signedUrl}
                  title={previewData.file.title}
                  style={{ width: '100%', height: '65vh', border: 'none', borderRadius: '12px', background: '#fff' }}
                />
              ) : (
                <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.9rem' }}>
                  <FileText size={48} color="#0ea5e9" />
                  <p style={{ color: 'var(--text-2)', fontSize: '0.9rem' }}>
                    Direct inline preview isn't available for <strong>{previewData.file.file_type.toUpperCase()}</strong> files.
                  </p>
                  <button
                    type="button"
                    className="pinterest-btn"
                    onClick={() => handleDownload(previewData.file.id)}
                  >
                    <Download size={16} /> Download File Securely
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

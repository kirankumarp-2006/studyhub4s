import React, { useState, useEffect, useCallback } from 'react';
import { useResearch } from '../../context/ResearchContext';
import {
  fetchCampusHubAPI, toggleResourceBookmarkAPI, submitResourceReviewAPI,
  reportResourceAPI, getSignedFileAccessAPI, formatBytes
} from '../../services/api';
import { Library, Search, Bookmark, Star, Flag, Eye, Download, X } from 'lucide-react';

const HUB_CATEGORIES = ['All', 'Class Notes', 'Previous Papers', 'Assignment Solutions', 'Study Material', 'Project Documents', 'Research'];

export const CampusHubPage = () => {
  const { showToast } = useResearch();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('recent');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);

  const [reviewFile, setReviewFile] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const [reportFile, setReportFile] = useState(null);
  const [reportReason, setReportReason] = useState('Inappropriate content');
  const [reportDetails, setReportDetails] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetchCampusHubAPI({ q: search, category, sort, bookmarked: onlyBookmarked });
      setItems(res.data || []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, category, sort, onlyBookmarked]);

  useEffect(() => {
    const t = setTimeout(loadData, 200);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleBookmark = async (fileId) => {
    try {
      const res = await toggleResourceBookmarkAPI(fileId);
      setItems((prev) => prev.map((i) => (i.id === fileId ? { ...i, bookmarked: res.bookmarked } : i)));
      showToast(res.bookmarked ? 'Bookmarked resource!' : 'Bookmark removed.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleOpen = async (fileId, download = false) => {
    try {
      const res = await getSignedFileAccessAPI(fileId, download);
      window.open(res.data.signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    try {
      await submitResourceReviewAPI(reviewFile.id, rating, comment);
      showToast('Review saved!', 'success');
      setReviewFile(null); setComment(''); setRating(5);
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    try {
      await reportResourceAPI(reportFile.id, reportReason, reportDetails);
      showToast('Content reported for review.', 'info');
      setReportFile(null); setReportDetails('');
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
          background: 'linear-gradient(135deg, rgba(87,155,255,0.16) 0%, rgba(128,85,246,0.14) 100%)',
          border: '1px solid var(--border-bright)'
        }}
      >
        <span className="status-badge" style={{ background: 'var(--info-soft)', color: 'var(--info)', marginBottom: '0.4rem' }}>
          <Library size={12} /> Permission-Safe Discovery
        </span>
        <h2 style={{ fontSize: '1.45rem', fontWeight: 800 }}>Campus Resource Hub</h2>
        <p style={{ color: 'var(--text-2)', fontSize: '0.86rem', marginTop: '0.2rem' }}>
          Discover, bookmark, rate, and review study resources you own or have permission to access.
        </p>
      </div>

      <div className="glass-panel" style={{ padding: '0.95rem 1.1rem', borderRadius: '18px', display: 'flex', flexWrap: 'wrap', gap: '0.7rem', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 220px' }}>
          <Search size={16} style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} />
          <input className="form-input" placeholder="Search subject, title, or uploader..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ paddingLeft: '2.55rem' }} />
        </div>
        <select className="form-select" style={{ width: 'auto', minWidth: '160px' }} value={category} onChange={(e) => setCategory(e.target.value)}>
          {HUB_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="form-select" style={{ width: 'auto', minWidth: '130px' }} value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="recent">Most Recent</option>
          <option value="popular">Top Rated</option>
        </select>
        <button type="button" className={`category-pill ${onlyBookmarked ? 'active' : ''}`} onClick={() => setOnlyBookmarked((p) => !p)}>
          <Bookmark size={14} /> Bookmarked
        </button>
      </div>

      {errorMsg && (
        <div style={{ padding: '0.85rem 1.1rem', borderRadius: '14px', background: 'var(--error-soft)', color: 'var(--error)', fontSize: '0.85rem', fontWeight: 600 }}>{errorMsg}</div>
      )}

      {loading ? (
        <div className="empty-state"><div className="spinner" /></div>
      ) : items.length === 0 ? (
        <div className="glass-panel empty-state" style={{ borderRadius: '22px' }}>
          <div className="empty-state-icon"><Library size={30} /></div>
          <h4 style={{ fontWeight: 800 }}>No matching resources</h4>
          <p style={{ color: 'var(--text-2)', fontSize: '0.85rem' }}>Upload resources in Shared Files or connect with friends to discover more materials.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem' }}>
          {items.map((item) => (
            <div key={item.id} className="glass-panel card-3d-hover" style={{ padding: '1.25rem', borderRadius: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.8rem' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.55rem' }}>
                  <span className="status-badge" style={{ background: 'var(--violet-soft)', color: 'var(--violet-light)' }}>{item.category}</span>
                  <div style={{ display: 'flex', gap: '0.35rem' }}>
                    <button type="button" onClick={() => handleBookmark(item.id)} style={{ background: 'none', border: 'none', color: item.bookmarked ? 'var(--cyan)' : 'var(--text-3)', cursor: 'pointer' }} title="Bookmark">
                      <Bookmark size={16} fill={item.bookmarked ? 'var(--cyan)' : 'none'} />
                    </button>
                    <button type="button" onClick={() => setReportFile(item)} style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer' }} title="Report">
                      <Flag size={15} />
                    </button>
                  </div>
                </div>
                <h4 style={{ fontSize: '0.98rem', fontWeight: 800 }}>{item.title}</h4>
                <p style={{ fontSize: '0.76rem', color: 'var(--text-3)', marginTop: '0.2rem' }}>
                  {(item.file_type || 'file').toUpperCase()} · {formatBytes(item.file_size_bytes)} · By {item.owner?.name || 'Peer'}
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.55rem', fontSize: '0.8rem', color: 'var(--warning)', fontWeight: 700 }}>
                  <Star size={14} fill="var(--warning)" /> {item.avgRating || '—'}
                  <span style={{ color: 'var(--text-3)', fontWeight: 500 }}>({item.reviewCount} review{item.reviewCount === 1 ? '' : 's'})</span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', paddingTop: '0.65rem', borderTop: '1px solid var(--border)' }}>
                <button type="button" className="btn-secondary" style={{ fontSize: '0.76rem', padding: '0.42rem 0.7rem' }} onClick={() => handleOpen(item.id, false)}><Eye size={13} /> View</button>
                <button type="button" className="btn-cyan" style={{ fontSize: '0.76rem', padding: '0.42rem 0.7rem' }} onClick={() => handleOpen(item.id, true)}><Download size={13} /></button>
                <button type="button" className="btn-primary" style={{ flex: 1, justifyContent: 'center', fontSize: '0.76rem', padding: '0.42rem 0.7rem' }} onClick={() => setReviewFile(item)}>
                  <Star size={13} /> Rate / Review
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {reviewFile && (
        <div className="modal-backdrop" onClick={() => setReviewFile(null)}>
          <div className="modal-content" style={{ maxWidth: '430px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Review Resource</h3>
              <button type="button" className="close-btn" onClick={() => setReviewFile(null)}><X size={18} /></button>
            </div>
            <form onSubmit={handleReviewSubmit} className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div style={{ fontSize: '0.88rem', color: 'var(--text-2)' }}><strong>{reviewFile.title}</strong></div>
              <div>
                <label className="form-label">Rating</label>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" onClick={() => setRating(n)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: n <= rating ? 'var(--warning)' : 'var(--text-3)' }}>
                      <Star size={26} fill={n <= rating ? 'var(--warning)' : 'none'} />
                    </button>
                  ))}
                </div>
              </div>
              <textarea className="form-textarea" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Share how helpful this material was..." />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button type="button" className="btn-secondary" onClick={() => setReviewFile(null)}>Cancel</button>
                <button type="submit" className="btn-primary">Submit Review</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {reportFile && (
        <div className="modal-backdrop" onClick={() => setReportFile(null)}>
          <div className="modal-content" style={{ maxWidth: '430px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Report Content</h3>
              <button type="button" className="close-btn" onClick={() => setReportFile(null)}><X size={18} /></button>
            </div>
            <form onSubmit={handleReportSubmit} className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <select className="form-select" value={reportReason} onChange={(e) => setReportReason(e.target.value)}>
                <option>Inappropriate content</option>
                <option>Plagiarism or copyright concern</option>
                <option>Misleading / wrong material</option>
                <option>Spam</option>
              </select>
              <textarea className="form-textarea" rows={3} value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} placeholder="Optional details..." />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button type="button" className="btn-secondary" onClick={() => setReportFile(null)}>Cancel</button>
                <button type="submit" className="btn-danger">Submit Report</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

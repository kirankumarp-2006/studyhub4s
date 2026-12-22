import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useResearch } from '../../context/ResearchContext';
import {
  fetchImagesFromAPI,
  uploadImageToAPI,
  toggleFavoriteAPI,
  deleteImageAPI
} from '../../services/api';
import {
  Upload, Image as ImageIcon, Search, Trash2, X, Eye, Star
} from 'lucide-react';

const ACADEMIC_CATEGORIES = [
  'All',
  'Study Notes',
  'Whiteboard & Class',
  'Diagrams & Flowcharts',
  'Assignments & Papers',
  'Formulas & Math'
];

export const ImageGallery = () => {
  const { showToast } = useResearch();

  const [galleryImages, setGalleryImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeAnalysisImage, setActiveAnalysisImage] = useState(null);

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Study Notes');
  const [selectedFileObj, setSelectedFileObj] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);

  const loadGallery = useCallback(async () => {
    setLoading(true);
    const data = await fetchImagesFromAPI({
      category: selectedCategory,
      favorites: onlyFavorites
    });
    setGalleryImages(data || []);
    setLoading(false);
  }, [selectedCategory, onlyFavorites]);

  useEffect(() => {
    loadGallery();
  }, [loadGallery]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const extOk = /\.(jpe?g|png|webp)$/i.test(file.name || '');
    if (!file.type?.startsWith('image/') && !extOk) {
      showToast('Please select a JPG, PNG, or WebP image file.', 'error');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('Image must be 10 MB or smaller.', 'error');
      return;
    }
    setSelectedFileObj(file);
    const reader = new FileReader();
    reader.onload = (evt) => setPreviewUrl(evt.target?.result || '');
    reader.readAsDataURL(file);
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFileObj) {
      showToast('Please select an image file first.', 'error');
      return;
    }
    setIsUploading(true);
    const titleToUse = newTitle.trim() || selectedFileObj.name;

    try {
      const fd = new FormData();
      fd.append('image', selectedFileObj);
      fd.append('title', titleToUse);
      fd.append('category', newCategory);
      fd.append('aiAnalysis', '');

      const created = await uploadImageToAPI(fd);
      if (created) {
        setGalleryImages((prev) => [created, ...prev]);
        showToast('Study image uploaded securely!', 'success');
        setShowUploadModal(false);
        setNewTitle('');
        setPreviewUrl('');
        setSelectedFileObj(null);
      } else {
        showToast('Upload failed. Please try again.', 'error');
      }
    } catch (err) {
      showToast(err.message || 'Upload failed. Please check file format and server connection.', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleToggleFavorite = async (img) => {
    const next = !img.isFavorite;
    setGalleryImages((prev) => prev.map((item) => (item.id === img.id ? { ...item, isFavorite: next } : item)));
    const updated = await toggleFavoriteAPI(img.id);
    if (!updated) {
      setGalleryImages((prev) => prev.map((item) => (item.id === img.id ? { ...item, isFavorite: !next } : item)));
      showToast('Could not update favourite.', 'error');
    } else {
      showToast(next ? 'Added to Favourites!' : 'Removed from Favourites.', 'info');
    }
  };

  const handleDeleteImage = async (id, title) => {
    const ok = await deleteImageAPI(id);
    if (ok) {
      setGalleryImages((prev) => prev.filter((img) => img.id !== id));
      if (activeAnalysisImage?.id === id) setActiveAnalysisImage(null);
      showToast(`Deleted "${title}".`, 'info');
    } else {
      showToast('Could not delete image.', 'error');
    }
  };

  const filteredImages = galleryImages.filter((img) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (img.title || '').toLowerCase().includes(q) || (img.category || '').toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div
        className="glass-panel"
        style={{
          padding: '1.5rem 1.75rem', borderRadius: '24px',
          background: 'linear-gradient(135deg, rgba(128, 85, 246,0.1) 0%, rgba(99,102,241,0.1) 100%)',
          border: '1px solid rgba(128, 85, 246,0.2)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem'
        }}
      >
        <div>
          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--red)', textTransform: 'uppercase', letterSpacing: '1px' }}>
            Private Study Gallery
          </span>
          <h2 style={{ fontSize: '1.45rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif", marginTop: '0.2rem' }}>
            Notes, Diagrams & Whiteboard Scans
          </h2>
          <p style={{ color: 'var(--text-2)', fontSize: '0.86rem', marginTop: '0.25rem' }}>
            Stored privately per student account with signed links, AI explanations, and favourites.
          </p>
        </div>

        <button type="button" className="pinterest-btn" onClick={() => setShowUploadModal(true)} style={{ borderRadius: '12px' }}>
          <Upload size={17} /> Upload Study Image
        </button>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`category-pill ${onlyFavorites ? 'active' : ''}`}
            onClick={() => setOnlyFavorites((prev) => !prev)}
            style={{ fontSize: '0.78rem', padding: '0.4rem 0.9rem' }}
          >
            <Star size={14} fill={onlyFavorites ? '#fff' : 'none'} /> Favourites
          </button>
          {ACADEMIC_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`category-pill ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
              style={{ fontSize: '0.78rem', padding: '0.4rem 0.9rem' }}
            >
              {cat}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', minWidth: '220px' }}>
          <Search size={15} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} />
          <input
            type="text"
            className="form-input"
            placeholder="Search study images..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingLeft: '2.4rem', paddingTop: '0.5rem', paddingBottom: '0.5rem', borderRadius: '99px', fontSize: '0.82rem' }}
          />
        </div>
      </div>

      {loading ? (
        <div className="empty-state"><div className="spinner" /></div>
      ) : filteredImages.length === 0 ? (
        <div className="glass-panel empty-state" style={{ borderRadius: '22px' }}>
          <div className="empty-state-icon"><ImageIcon size={30} /></div>
          <h4 style={{ fontWeight: 800 }}>No study images yet</h4>
          <p style={{ color: 'var(--text-2)', fontSize: '0.85rem', maxWidth: '340px' }}>
            Upload whiteboard photos, handwritten notes, or diagrams to keep them privately organized with AI notes.
          </p>
          <button type="button" className="pinterest-btn" style={{ borderRadius: '12px' }} onClick={() => setShowUploadModal(true)}>
            <Upload size={16} /> Upload Image
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: '1rem' }}>
          {filteredImages.map((img) => (
            <div key={img.id} className="glass-panel" style={{ borderRadius: '20px', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div style={{ position: 'relative', height: '180px', background: '#000', cursor: 'pointer' }} onClick={() => setActiveAnalysisImage(img)}>
                <img src={img.url} alt={img.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                <span style={{ position: 'absolute', top: '0.6rem', left: '0.6rem', fontSize: '0.68rem', padding: '0.18rem 0.55rem', borderRadius: '99px', background: 'rgba(0,0,0,0.72)', color: '#fff', fontWeight: 700 }}>
                  {img.category}
                </span>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); handleToggleFavorite(img); }}
                  style={{ position: 'absolute', top: '0.55rem', right: '0.55rem', width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(0,0,0,0.65)', border: 'none', color: img.isFavorite ? '#f59e0b' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                  title="Toggle Favourite"
                >
                  <Star size={15} fill={img.isFavorite ? '#f59e0b' : 'none'} />
                </button>
              </div>
              <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <h4 style={{ fontSize: '0.94rem', fontWeight: 800 }}>{img.title}</h4>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.45rem', borderTop: '1px solid var(--border)' }}>
                  <button type="button" onClick={() => setActiveAnalysisImage(img)} style={{ background: 'none', border: 'none', color: '#818cf8', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Eye size={14} /> View Notes
                  </button>
                  <button type="button" onClick={() => handleDeleteImage(img.id, img.title)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '2px' }} title="Delete">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="modal-backdrop" onClick={() => setShowUploadModal(false)}>
          <div className="modal-content" style={{ maxWidth: '490px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Upload Study Image</h3>
              <button type="button" className="close-btn" onClick={() => setShowUploadModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleUploadSubmit} className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Image Title *</label>
                <input className="form-input" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g. AVL Tree Rotations Diagram" required />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Category</label>
                <select className="form-select" value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
                  {ACADEMIC_CATEGORIES.filter((c) => c !== 'All').map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="dropzone" style={{ padding: '1.25rem' }} onClick={() => fileInputRef.current?.click()}>
                <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={handleFileChange} />
                {previewUrl ? (
                  <img src={previewUrl} alt="Preview" style={{ maxHeight: '160px', borderRadius: '10px', margin: '0 auto' }} />
                ) : (
                  <>
                    <ImageIcon size={28} color="var(--red)" style={{ marginBottom: '0.4rem' }} />
                    <p style={{ fontSize: '0.86rem', fontWeight: 700 }}>Click to select JPG, PNG, or WebP (max 10 MB)</p>
                  </>
                )}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                <button type="button" className="btn-secondary" onClick={() => setShowUploadModal(false)}>Cancel</button>
                <button type="submit" className="pinterest-btn" disabled={isUploading || !selectedFileObj} style={{ borderRadius: '12px' }}>
                  <Upload size={15} /> {isUploading ? 'Uploading…' : 'Upload Image'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {activeAnalysisImage && (
        <div className="modal-backdrop" onClick={() => setActiveAnalysisImage(null)}>
          <div className="modal-content" style={{ maxWidth: '860px', width: '94%' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{activeAnalysisImage.title}</h3>
              <button type="button" className="close-btn" onClick={() => setActiveAnalysisImage(null)}><X size={18} /></button>
            </div>
            <div className="modal-body two-col-grid">
              <div style={{ background: '#000', borderRadius: '14px', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <img src={activeAnalysisImage.url} alt={activeAnalysisImage.title} style={{ width: '100%', maxHeight: '60vh', objectFit: 'contain' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                <span className="status-badge" style={{ width: 'fit-content', background: 'rgba(99,102,241,0.16)', color: '#818cf8' }}>
                  {activeAnalysisImage.category}
                </span>
                <div style={{ fontSize: '0.86rem', color: 'var(--text-2)', lineHeight: 1.65, whiteSpace: 'pre-line', background: 'rgba(0,0,0,0.2)', padding: '1rem', borderRadius: '14px', border: '1px solid var(--border)', maxHeight: '50vh', overflowY: 'auto' }}>
                  {activeAnalysisImage.aiAnalysis || 'No AI analysis stored for this image.'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

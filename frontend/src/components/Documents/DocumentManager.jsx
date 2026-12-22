import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useResearch } from '../../context/ResearchContext';
import { getSignedFileAccessAPI } from '../../services/api';
import { 
  FileText, 
  Upload, 
  Sparkles, 
  Eye, 
  X, 
  Download, 
  FileCode, 
  FileSpreadsheet, 
  Share2
} from 'lucide-react';

export const DocumentManager = () => {
  const navigate = useNavigate();
  const { 
    documents, 
    uploadNewDocument, 
    summarizeDocumentWithAi, 
    showToast,
    activeDocumentPreview,
    setActiveDocumentPreview
  } = useResearch();

  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  const handleFileSelect = (file) => {
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', file.name);
    uploadNewDocument(formData);
  };

  const handleDownloadDoc = async (docId) => {
    try {
      const res = await getSignedFileAccessAPI(docId, true);
      window.open(res.data.signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast(err.message || 'Could not download document.', 'error');
    }
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    else if (e.type === 'dragleave') setDragActive(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Upload Dropzone */}
      <div 
        className={`dropzone ${dragActive ? 'active' : ''}`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        style={{ padding: '2rem 1.5rem', borderRadius: '24px' }}
      >
        <Upload size={36} color="var(--pinterest-red)" style={{ marginBottom: '0.5rem' }} />
        <h3 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: '0.2rem' }}>
          Drag & Drop Research Documents or Media Files
        </h3>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
          Supports PDF, DOCX, CSV Datasets, and Images up to 25 MB
        </p>
        <button type="button" className="pinterest-btn" style={{ padding: '0.5rem 1.25rem' }}>
          Browse Local Files
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.txt,.md,.zip,.png,.jpg,.jpeg,.webp"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) handleFileSelect(f);
          }}
        />
      </div>

      {/* Documents Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.25rem' }}>
        {documents.map(doc => (
          <div 
            key={doc.id}
            className="glass-panel"
            style={{
              padding: '1.25rem',
              borderRadius: '20px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between'
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {doc.fileType === 'pdf' ? <FileText size={20} color="#8055F6" /> : (doc.fileType === 'sheet' || doc.fileType === 'dataset' ? <FileSpreadsheet size={20} color="#10b981" /> : <FileCode size={20} color="#6366f1" />)}
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                    {doc.fileType || 'file'} • {doc.fileSize}
                  </span>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: '32px', height: '32px' }}
                  onClick={() => setActiveDocumentPreview(doc)}
                  title="Preview Document"
                >
                  <Eye size={15} />
                </button>
              </div>

              <h4 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '0.5rem', lineHeight: 1.3 }}>
                {doc.title}
              </h4>

              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.4, marginBottom: '1rem' }}>
                {doc.summary ? (doc.summary.length > 110 ? doc.summary.slice(0, 110) + '...' : doc.summary) : 'Click Summarize to generate an executive AI summary.'}
              </p>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
              <button
                type="button"
                className="category-pill active"
                style={{ flex: 1, justifyContent: 'center', fontSize: '0.8rem', padding: '0.45rem' }}
                onClick={() => summarizeDocumentWithAi(doc)}
              >
                <Sparkles size={14} /> Summarize with AI
              </button>
              <button
                type="button"
                className="category-pill"
                style={{ justifyContent: 'center', fontSize: '0.8rem', padding: '0.45rem 0.8rem' }}
                onClick={() => setActiveDocumentPreview(doc)}
              >
                Read
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Document Reader Preview Modal */}
      {activeDocumentPreview && (
        <div className="modal-backdrop" onClick={() => setActiveDocumentPreview(null)}>
          <div className="modal-content" style={{ maxWidth: '750px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="category-badge" style={{ marginBottom: '0.3rem', display: 'inline-block' }}>
                  {(activeDocumentPreview.fileType || 'FILE').toUpperCase()} ({activeDocumentPreview.fileSize})
                </span>
                <h2 className="modal-title">{activeDocumentPreview.title}</h2>
              </div>
              <button className="close-btn" onClick={() => setActiveDocumentPreview(null)}>
                <X size={20} />
              </button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Executive AI Summary Box */}
              <div 
                style={{ 
                  background: 'rgba(128, 85, 246, 0.08)', 
                  border: '1px solid rgba(128, 85, 246, 0.25)', 
                  padding: '1.25rem', 
                  borderRadius: '16px' 
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 800, color: '#25C8F5', marginBottom: '0.5rem' }}>
                  <Sparkles size={16} /> AI Executive Summary
                </div>
                <div style={{ fontSize: '0.88rem', color: 'var(--text-primary)', lineHeight: 1.6, whiteSpace: 'pre-line' }}>
                  {activeDocumentPreview.summary}
                </div>
              </div>

              {/* Document Extracted Text */}
              <div>
                <h4 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.5rem' }}>Extracted Text & Content</h4>
                <div 
                  style={{ 
                    background: 'rgba(0,0,0,0.3)', 
                    padding: '1rem', 
                    borderRadius: '12px', 
                    border: '1px solid var(--border-color)',
                    fontSize: '0.85rem',
                    fontFamily: 'monospace',
                    color: 'var(--text-secondary)',
                    maxHeight: '220px',
                    overflowY: 'auto'
                  }}
                >
                  {activeDocumentPreview.extractedText || 'No text extracted.'}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => navigate('/shared-files?tab=shared-by-me')}
                >
                  <Share2 size={15} /> Manage Sharing
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => handleDownloadDoc(activeDocumentPreview.id)}
                >
                  <Download size={15} /> Download
                </button>
                <button
                  type="button"
                  className="pinterest-btn"
                  onClick={() => summarizeDocumentWithAi(activeDocumentPreview)}
                >
                  <Sparkles size={16} /> Re-Summarize with AI
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { X, ZoomIn, ZoomOut, Check, Move, RotateCcw, AlertCircle } from 'lucide-react';
import { ModalPortal } from '../Common/ModalPortal';

const PREVIEW_SIZE = 240;
const OUTPUT_SIZE = 512;

export const AvatarCropModal = ({ fileUrl, onCancel, onConfirm, isUploading }) => {
  const imgRef = useRef(null);
  const draggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0 });

  const [imgSize, setImgSize] = useState({ w: 0, h: 0 });
  const [imgError, setImgError] = useState('');
  const [cropError, setCropError] = useState('');
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const baseScale =
    imgSize.w && imgSize.h ? Math.max(PREVIEW_SIZE / imgSize.w, PREVIEW_SIZE / imgSize.h) : 1;
  const totalScale = baseScale * zoom;

  const clampOffset = useCallback(
    (ox, oy, z) => {
      if (!imgSize.w || !imgSize.h) return { x: 0, y: 0 };
      const sc = Math.max(PREVIEW_SIZE / imgSize.w, PREVIEW_SIZE / imgSize.h) * z;
      const maxX = Math.max(0, (imgSize.w * sc - PREVIEW_SIZE) / 2);
      const maxY = Math.max(0, (imgSize.h * sc - PREVIEW_SIZE) / 2);
      return {
        x: Math.max(-maxX, Math.min(maxX, ox)),
        y: Math.max(-maxY, Math.min(maxY, oy))
      };
    },
    [imgSize.w, imgSize.h]
  );

  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setImgError('');
    setCropError('');
  }, [fileUrl]);

  // Global drag listeners so dragging outside the circle never gets stuck
  useEffect(() => {
    const onMove = (e) => {
      if (!draggingRef.current) return;
      const pt = e.touches ? e.touches[0] : e;
      if (!pt) return;
      if (e.cancelable) e.preventDefault();
      setOffset(clampOffset(pt.clientX - dragStartRef.current.x, pt.clientY - dragStartRef.current.y, zoom));
    };
    const onUp = () => {
      draggingRef.current = false;
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !isUploading) onCancel();
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onUp);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [clampOffset, zoom, isUploading, onCancel]);

  const handleImageLoad = (e) => {
    const w = e.currentTarget.naturalWidth;
    const h = e.currentTarget.naturalHeight;
    if (!w || !h) {
      setImgError('Could not read image dimensions. Please choose another image.');
      return;
    }
    setImgSize({ w, h });
    setOffset({ x: 0, y: 0 });
    setZoom(1);
  };

  const handlePointerDown = (e) => {
    if (isUploading || imgError || !imgSize.w) return;
    draggingRef.current = true;
    const pt = e.touches ? e.touches[0] : e;
    dragStartRef.current = { x: pt.clientX - offset.x, y: pt.clientY - offset.y };
  };

  const handleZoomChange = (nextZ) => {
    if (isUploading) return;
    const z = Math.max(1, Math.min(3, Number(nextZ.toFixed(2))));
    setZoom(z);
    setOffset((prev) => clampOffset(prev.x, prev.y, z));
  };

  const handleWheel = (e) => {
    if (isUploading || !imgSize.w) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    handleZoomChange(zoom + delta);
  };

  const handleReset = () => {
    if (isUploading) return;
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setCropError('');
  };

  const canvasToValidatedBlob = (canvas, type, quality) =>
    new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), type, quality);
    });

  const handleConfirm = async () => {
    const img = imgRef.current;
    setCropError('');

    if (!img || !img.complete || !imgSize.w || !imgSize.h) {
      setCropError('Image is still loading. Please wait a moment and try again.');
      return;
    }

    try {
      const canvas = document.createElement('canvas');
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setCropError('Canvas rendering is not supported in this browser.');
        return;
      }

      const ratio = OUTPUT_SIZE / PREVIEW_SIZE;
      const drawW = imgSize.w * totalScale * ratio;
      const drawH = imgSize.h * totalScale * ratio;
      const dx = (OUTPUT_SIZE - drawW) / 2 + offset.x * ratio;
      const dy = (OUTPUT_SIZE - drawH) / 2 + offset.y * ratio;

      ctx.fillStyle = '#090D1A';
      ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, dx, dy, drawW, drawH);

      // Prefer WebP, fallback to JPEG if browser cannot encode WebP
      let blob = await canvasToValidatedBlob(canvas, 'image/webp', 0.9);
      if (!blob || blob.size === 0 || blob.type !== 'image/webp') {
        blob = await canvasToValidatedBlob(canvas, 'image/jpeg', 0.9);
      }

      if (!blob || blob.size === 0) {
        setCropError('Failed to generate cropped image. Please try a different JPG or PNG photo.');
        return;
      }

      const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
      onConfirm(blob, `avatar.${ext}`);
    } catch (err) {
      setCropError(err?.message || 'Could not crop this image. Please try another photo.');
    }
  };

  return (
    <ModalPortal>
      <div
        className="modal-backdrop"
        style={{ zIndex: 2000 }}
        onClick={() => {
          if (!isUploading) onCancel();
        }}
      >
        <div
          className="modal-content"
          style={{ maxWidth: '430px', width: '94%' }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-header">
            <h3 className="modal-title">Crop Profile Picture</h3>
            <button
              type="button"
              className="close-btn"
              onClick={onCancel}
              disabled={isUploading}
              aria-label="Close crop dialog"
            >
              <X size={18} />
            </button>
          </div>

          <div
            className="modal-body"
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}
          >
            {(imgError || cropError) && (
              <div
                style={{
                  width: '100%',
                  padding: '0.65rem 0.9rem',
                  borderRadius: '12px',
                  background: 'var(--error-soft)',
                  border: '1px solid rgba(255,100,124,0.35)',
                  color: 'var(--error)',
                  fontSize: '0.82rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem'
                }}
              >
                <AlertCircle size={15} style={{ flexShrink: 0 }} />
                <span>{imgError || cropError}</span>
              </div>
            )}

            {/* Circular Drag Crop Viewport */}
            <div
              onMouseDown={handlePointerDown}
              onTouchStart={handlePointerDown}
              onWheel={handleWheel}
              style={{
                width: `${PREVIEW_SIZE}px`,
                height: `${PREVIEW_SIZE}px`,
                borderRadius: '50%',
                overflow: 'hidden',
                position: 'relative',
                background: '#090D1A',
                border: '3px solid var(--cyan)',
                boxShadow: '0 0 32px rgba(37, 200, 245, 0.25)',
                cursor: isUploading ? 'wait' : 'grab',
                touchAction: 'none',
                userSelect: 'none'
              }}
            >
              <img
                ref={imgRef}
                src={fileUrl}
                alt="Crop preview"
                onLoad={handleImageLoad}
                onError={() => setImgError('Unable to load selected image. Please pick a valid JPG, PNG, or WebP file.')}
                draggable={false}
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  width: imgSize.w ? `${imgSize.w * totalScale}px` : '100%',
                  height: imgSize.h ? `${imgSize.h * totalScale}px` : '100%',
                  transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                  pointerEvents: 'none',
                  opacity: imgSize.w ? 1 : 0
                }}
              />
            </div>

            <div style={{ fontSize: '0.76rem', color: 'var(--text-3)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Move size={13} /> Drag to reposition · Scroll or slide to zoom ({Math.round(zoom * 100)}%)
            </div>

            {/* Zoom Controls */}
            <div style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <button
                type="button"
                className="icon-btn"
                style={{ width: '34px', height: '34px', flexShrink: 0 }}
                disabled={isUploading || zoom <= 1}
                onClick={() => handleZoomChange(zoom - 0.15)}
                aria-label="Zoom out"
              >
                <ZoomOut size={15} />
              </button>
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                disabled={isUploading}
                onChange={(e) => handleZoomChange(Number(e.target.value))}
                style={{ flex: 1, accentColor: 'var(--violet)', cursor: 'pointer' }}
                aria-label="Zoom level"
              />
              <button
                type="button"
                className="icon-btn"
                style={{ width: '34px', height: '34px', flexShrink: 0 }}
                disabled={isUploading || zoom >= 3}
                onClick={() => handleZoomChange(zoom + 0.15)}
                aria-label="Zoom in"
              >
                <ZoomIn size={15} />
              </button>
            </div>

            <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', paddingTop: '0.4rem', borderTop: '1px solid var(--border)' }}>
              <button
                type="button"
                className="btn-secondary"
                style={{ fontSize: '0.8rem', padding: '0.48rem 0.8rem' }}
                onClick={handleReset}
                disabled={isUploading || (zoom === 1 && offset.x === 0 && offset.y === 0)}
              >
                <RotateCcw size={14} /> Reset
              </button>
              <div style={{ display: 'flex', gap: '0.55rem' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={onCancel}
                  disabled={isUploading}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleConfirm}
                  disabled={isUploading || Boolean(imgError) || !imgSize.w}
                >
                  <Check size={16} /> {isUploading ? 'Uploading…' : 'Confirm & Save'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};

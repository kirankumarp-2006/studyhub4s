import React, { useState, useEffect } from 'react';

function getInitials(name = '') {
  const clean = String(name || '').trim();
  if (!clean) return 'S';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const UserAvatar = ({
  src,
  name = 'Student',
  size = 40,
  border,
  className = '',
  style = {},
  onClick
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const validSrc = Boolean(src && typeof src === 'string' && src.trim() && !imgError);
  const fontSize = Math.max(11, Math.round(size * 0.38));

  const sharedStyle = {
    width: `${size}px`,
    height: `${size}px`,
    borderRadius: '50%',
    flexShrink: 0,
    border: border || '2px solid rgba(128, 85, 246, 0.45)',
    overflow: 'hidden',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: onClick ? 'pointer' : undefined,
    ...style
  };

  if (validSrc) {
    return (
      <img
        src={src}
        alt={name}
        className={className}
        onClick={onClick}
        onError={() => setImgError(true)}
        style={{
          ...sharedStyle,
          objectFit: 'cover',
          background: 'var(--bg-elevated)'
        }}
      />
    );
  }

  return (
    <div
      className={className}
      onClick={onClick}
      aria-label={name}
      style={{
        ...sharedStyle,
        background: 'var(--grad-ai)',
        color: '#FFFFFF',
        fontWeight: 800,
        fontSize: `${fontSize}px`,
        fontFamily: "'Outfit', sans-serif",
        letterSpacing: '0.02em',
        userSelect: 'none'
      }}
    >
      {getInitials(name)}
    </div>
  );
};

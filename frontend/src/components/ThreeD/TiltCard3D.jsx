import React, { useState } from 'react';
import { useReducedMotion } from './WebGLSupport';

export const TiltCard3D = ({
  children,
  className = '',
  style = {},
  maxTilt = 6,
  glare = true,
  onClick
}) => {
  const reducedMotion = useReducedMotion();
  const [transform, setTransform] = useState('');
  const [glarePos, setGlarePos] = useState({ x: 50, y: 50, active: false });

  const handleMove = (e) => {
    if (reducedMotion || e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotY = (px - 0.5) * maxTilt * 2;
    const rotX = (0.5 - py) * maxTilt * 2;
    setTransform(
      `perspective(950px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateY(-3px)`
    );
    if (glare) {
      setGlarePos({ x: Math.round(px * 100), y: Math.round(py * 100), active: true });
    }
  };

  const handleLeave = () => {
    setTransform('');
    setGlarePos((prev) => (prev.active ? { ...prev, active: false } : prev));
  };

  return (
    <div
      className={className}
      onClick={onClick}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={{
        ...style,
        position: style.position || 'relative',
        overflow: style.overflow || 'hidden',
        transform: transform || undefined,
        transition: transform
          ? 'transform 0.08s ease-out'
          : 'transform 0.35s cubic-bezier(0.16, 1, 0.3, 1)'
      }}
    >
      {glare && glarePos.active && !reducedMotion && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            borderRadius: 'inherit',
            background: `radial-gradient(240px circle at ${glarePos.x}% ${glarePos.y}%, rgba(167, 139, 250, 0.16), rgba(37, 200, 245, 0.06) 42%, transparent 72%)`,
            zIndex: 0
          }}
        />
      )}
      {children}
    </div>
  );
};

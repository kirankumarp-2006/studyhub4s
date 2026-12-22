import React, { useMemo } from 'react';
import { useReducedMotion } from './WebGLSupport';

export const BackgroundParticles = ({ count = 20 }) => {
  const reducedMotion = useReducedMotion();

  const particles = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        left: `${(i * 19 + 7) % 98}%`,
        top: `${(i * 31 + 12) % 96}%`,
        size: 2 + (i % 4),
        duration: 18 + (i % 14) * 2,
        delay: -(i * 2.1),
        color: i % 3 === 0 ? '#25C8F5' : i % 3 === 1 ? '#8055F6' : '#A78BFA'
      })),
    [count]
  );

  if (reducedMotion) return null;

  return (
    <div className="ambient-particles" aria-hidden="true">
      {particles.map((p) => (
        <span
          key={p.id}
          className="ambient-particle"
          style={{
            left: p.left,
            top: p.top,
            width: `${p.size}px`,
            height: `${p.size}px`,
            background: p.color,
            boxShadow: `0 0 ${p.size * 4}px ${p.color}`,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`
          }}
        />
      ))}
    </div>
  );
};

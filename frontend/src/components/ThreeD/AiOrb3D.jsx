import React from 'react';
import { Sparkles, AlertTriangle, Radio } from 'lucide-react';

const STATE_CONFIG = {
  idle: {
    bg: 'var(--grad-ai)',
    ring1: 'rgba(37, 200, 245, 0.55)',
    ring2: 'rgba(167, 139, 250, 0.4)',
    anim: 'pulse-orb 3.6s ease-in-out infinite',
    spin1: 'spin-slow 6s linear infinite',
    spin2: 'spin-slow 9s linear infinite reverse'
  },
  listening: {
    bg: 'linear-gradient(135deg, #25C8F5, #579BFF)',
    ring1: 'rgba(37, 200, 245, 0.85)',
    ring2: 'rgba(87, 155, 255, 0.55)',
    anim: 'orb-listening 1.5s ease-in-out infinite',
    spin1: 'spin-slow 3.5s linear infinite',
    spin2: 'spin-slow 5s linear infinite reverse'
  },
  thinking: {
    bg: 'linear-gradient(135deg, #6841DC, #8055F6, #25C8F5)',
    ring1: 'rgba(37, 200, 245, 0.95)',
    ring2: 'rgba(167, 139, 250, 0.85)',
    anim: 'orb-thinking 1.2s ease-in-out infinite',
    spin1: 'spin-slow 1.2s linear infinite',
    spin2: 'spin-slow 1.8s linear infinite reverse'
  },
  responding: {
    bg: 'linear-gradient(135deg, #19C995, #25C8F5, #8055F6)',
    ring1: 'rgba(25, 201, 149, 0.85)',
    ring2: 'rgba(37, 200, 245, 0.65)',
    anim: 'orb-responding 1.1s ease-out infinite',
    spin1: 'spin-slow 2.2s linear infinite',
    spin2: 'spin-slow 3s linear infinite reverse'
  },
  error: {
    bg: 'linear-gradient(135deg, #FF647C, #B91C1C)',
    ring1: 'rgba(255, 100, 124, 0.8)',
    ring2: 'rgba(255, 100, 124, 0.35)',
    anim: 'orb-error 2.2s ease-in-out infinite',
    spin1: 'none',
    spin2: 'none'
  }
};

/**
 * Holographic AI Assistant orb driven by real request lifecycle state:
 * 'idle' | 'listening' | 'thinking' | 'responding' | 'error'
 */
export const AiOrb3D = ({ size = 44, state = 'idle' }) => {
  const cfg = STATE_CONFIG[state] || STATE_CONFIG.idle;
  const iconSize = Math.round(size * 0.45);

  return (
    <div
      className={`ai-orb-3d ai-orb-${state}`}
      title={`AI Status: ${state}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: '50%',
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: cfg.bg,
        animation: cfg.anim,
        flexShrink: 0,
        transition: 'background 0.3s ease'
      }}
    >
      {/* Outer primary orbital ring */}
      <div
        style={{
          position: 'absolute',
          inset: '-4px',
          borderRadius: '50%',
          border: `1.6px solid ${cfg.ring1}`,
          borderTopColor: 'transparent',
          animation: cfg.spin1
        }}
      />
      {/* Outer secondary counter-orbital ring */}
      <div
        style={{
          position: 'absolute',
          inset: '-8px',
          borderRadius: '50%',
          border: `1px dashed ${cfg.ring2}`,
          opacity: state === 'error' ? 0.55 : 0.8,
          animation: cfg.spin2
        }}
      />
      {state === 'error' ? (
        <AlertTriangle size={iconSize} color="#FFFFFF" />
      ) : state === 'listening' ? (
        <Radio size={iconSize} color="#FFFFFF" />
      ) : (
        <Sparkles size={iconSize} color="#FFFFFF" />
      )}
    </div>
  );
};

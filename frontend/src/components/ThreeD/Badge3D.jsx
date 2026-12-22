import React from 'react';
import {
  Award, CheckCircle2, Target, Flame, Zap, Crown, BookOpen,
  Share2, Users, Trophy, Compass, Radio, Lock
} from 'lucide-react';

const ICONS = {
  check: CheckCircle2,
  target: Target,
  flame: Flame,
  zap: Zap,
  crown: Crown,
  book: BookOpen,
  share: Share2,
  users: Users,
  trophy: Trophy,
  compass: Compass,
  radio: Radio,
  award: Award
};

const RARITY_STYLES = {
  common: { grad: 'linear-gradient(135deg, #579BFF, #8055F6)', glow: 'rgba(87, 155, 255, 0.3)', label: '#579BFF' },
  rare: { grad: 'linear-gradient(135deg, #8055F6, #25C8F5)', glow: 'rgba(37, 200, 245, 0.35)', label: '#25C8F5' },
  epic: { grad: 'linear-gradient(135deg, #6841DC, #FF647C)', glow: 'rgba(167, 139, 250, 0.4)', label: '#A78BFA' },
  legendary: { grad: 'linear-gradient(135deg, #F5B94C, #FF647C)', glow: 'rgba(245, 185, 76, 0.4)', label: '#F5B94C' }
};

export const Badge3D = ({ badge }) => {
  const Icon = ICONS[badge.icon] || Award;
  const r = RARITY_STYLES[badge.rarity] || RARITY_STYLES.common;
  const unlocked = Boolean(badge.unlocked);

  return (
    <div
      className="badge-3d-wrap glass-panel"
      style={{
        padding: '1.15rem',
        borderRadius: '20px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: '0.6rem',
        opacity: unlocked ? 1 : 0.58,
        borderColor: unlocked ? 'rgba(128,85,246,0.35)' : 'var(--border)'
      }}
    >
      <div
        className="badge-3d-coin"
        style={{
          width: '66px',
          height: '66px',
          borderRadius: '50%',
          background: unlocked ? r.grad : 'var(--bg-elevated)',
          border: unlocked ? '2px solid rgba(255,255,255,0.28)' : '2px dashed var(--border)',
          boxShadow: unlocked ? `0 10px 26px ${r.glow}, inset 0 2px 6px rgba(255,255,255,0.25)` : 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: unlocked ? '#fff' : 'var(--text-3)'
        }}
      >
        {unlocked ? <Icon size={28} /> : <Lock size={22} />}
      </div>
      <div>
        <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-1)' }}>{badge.title}</div>
        <div style={{ fontSize: '0.73rem', color: 'var(--text-2)', marginTop: '0.15rem', lineHeight: 1.4 }}>
          {badge.description}
        </div>
      </div>
      <span
        className="status-badge"
        style={{
          textTransform: 'uppercase',
          fontSize: '0.64rem',
          background: unlocked ? `${r.label}22` : 'rgba(255,255,255,0.05)',
          color: unlocked ? r.label : 'var(--text-3)'
        }}
      >
        {unlocked ? `${badge.rarity} · Unlocked` : `${badge.rarity} · Locked`}
      </span>
    </div>
  );
};

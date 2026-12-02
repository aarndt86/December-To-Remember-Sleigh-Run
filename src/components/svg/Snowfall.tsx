import React from 'react';

const FLAKES = Array.from({ length: 26 }, (_, i) => ({
  id: i,
  left: `${(i * 37 + 11) % 100}%`,
  size: 3 + (i % 4) * 1.6,
  duration: `${10 + (i % 7) * 2.2}s`,
  delay: `${-((i * 1.7) % 14)}s`,
  opacity: 0.25 + (i % 4) * 0.14,
}));

export const Snowfall: React.FC<{ enabled: boolean; reducedMotion: boolean }> = ({
  enabled,
  reducedMotion,
}) => {
  if (!enabled || reducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
        zIndex: 5,
      }}
    >
      {FLAKES.map((f) => (
        <span
          key={f.id}
          style={{
            position: 'absolute',
            top: '-12px',
            left: f.left,
            width: `${f.size}px`,
            height: `${f.size}px`,
            borderRadius: '50%',
            background: '#FFFFFF',
            opacity: f.opacity,
            boxShadow: '0 0 6px rgba(255,255,255,0.65)',
            animation: `snowfall-drift ${f.duration} linear ${f.delay} infinite`,
          }}
        />
      ))}
    </div>
  );
};

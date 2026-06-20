'use client';

// ============================================================================
// Dust Particles — Our Infinite Notebook
// ============================================================================
// Slowly floating dust particles for atmospheric depth.
// Uses CSS animations for performance (no JS animation loop).
// ============================================================================

import React, { useMemo } from 'react';

const PARTICLE_COUNT = 22;

interface Particle {
  id: number;
  size: number;
  x: number;
  y: number;
  opacity: number;
  duration: number;
  delay: number;
  driftX: number;
  driftY: number;
}

export default function DustParticles() {
  const particles = useMemo<Particle[]>(() => {
    return Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
      id: i,
      size: 0.5 + Math.random() * 1.5,
      x: Math.random() * 100,
      y: Math.random() * 100,
      opacity: 0.08 + Math.random() * 0.18,
      duration: 18 + Math.random() * 25,
      delay: Math.random() * -30,
      driftX: (Math.random() - 0.5) * 150,
      driftY: (Math.random() - 0.5) * 100,
    }));
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-30 overflow-hidden">
      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute rounded-full"
          style={{
            width: `${p.size}px`,
            height: `${p.size}px`,
            left: `${p.x}%`,
            top: `${p.y}%`,
            opacity: p.opacity,
            backgroundColor: 'rgba(210, 195, 170, 0.9)',
            animation: `dust-float-${p.id} ${p.duration}s ease-in-out ${p.delay}s infinite`,
            boxShadow: p.size > 1.2 ? '0 0 2px rgba(210, 195, 170, 0.3)' : 'none',
          }}
        />
      ))}
      <style>{`
        ${particles.map((p) => `
          @keyframes dust-float-${p.id} {
            0%, 100% { transform: translate(0, 0); }
            25% { transform: translate(${p.driftX * 0.3}px, ${p.driftY * 0.7}px); }
            50% { transform: translate(${p.driftX}px, ${p.driftY}px); }
            75% { transform: translate(${p.driftX * 0.6}px, ${p.driftY * 0.2}px); }
          }
        `).join('\n')}
      `}</style>
    </div>
  );
}

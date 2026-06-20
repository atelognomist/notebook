'use client';

// ============================================================================
// Desk Surface — Our Infinite Notebook
// ============================================================================
// The notebook sits on a real desk. This is the background surface.
// Warm wood grain rendered via CSS gradients (no image assets needed).
// ============================================================================

import React from 'react';

export default function DeskSurface() {
  return (
    <div
      className="fixed inset-0 z-0"
      style={{
        background: `
          linear-gradient(180deg, #6b5240 0%, #7a5f4a 20%, #8b6b4a 50%, #7a5f4a 80%, #6b5240 100%)
        `,
      }}
    >
      {/* Wood grain lines */}
      <div
        className="absolute inset-0 opacity-[0.08]"
        style={{
          backgroundImage: `
            repeating-linear-gradient(
              0deg,
              transparent,
              transparent 8px,
              rgba(0, 0, 0, 0.1) 8px,
              rgba(0, 0, 0, 0.1) 9px,
              transparent 9px,
              transparent 20px
            ),
            repeating-linear-gradient(
              90deg,
              transparent,
              transparent 60px,
              rgba(0, 0, 0, 0.03) 60px,
              rgba(0, 0, 0, 0.03) 61px
            )
          `,
        }}
      />

      {/* Subtle warm glow in center (where the notebook sits) */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(
            ellipse 70% 70% at 50% 50%,
            rgba(255, 240, 210, 0.06) 0%,
            transparent 100%
          )`,
        }}
      />
    </div>
  );
}

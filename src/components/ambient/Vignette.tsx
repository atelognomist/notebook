'use client';

// ============================================================================
// Vignette — Our Infinite Notebook
// ============================================================================
// Soft darkening at viewport edges for depth and focus.
// Intensity adjusts with time of day (stronger at night).
// ============================================================================

import React from 'react';

interface VignetteProps {
  intensity?: number; // 0–1, default 0.4
}

export default function Vignette({ intensity = 0.4 }: VignetteProps) {
  return (
    <div
      className="fixed inset-0 pointer-events-none z-30"
      style={{
        background: `radial-gradient(
          ellipse at center,
          transparent 40%,
          rgba(30, 22, 14, ${intensity * 0.3}) 70%,
          rgba(20, 14, 8, ${intensity * 0.6}) 100%
        )`,
        transition: 'background 30s ease',
      }}
    />
  );
}

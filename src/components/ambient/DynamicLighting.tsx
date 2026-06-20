'use client';

// ============================================================================
// Dynamic Lighting — Our Infinite Notebook
// ============================================================================
// Real-time lighting system synchronized to user's local time.
// Morning golden light → Afternoon daylight → Sunset warmth → Night desk lamp.
// Transitions are imperceptible (30s CSS transition).
// ============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import type { TimeOfDay } from '@/types';

/** Determine the current time-of-day phase */
function getTimeOfDay(): TimeOfDay {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 9) return 'morning';
  if (hour >= 9 && hour < 16) return 'afternoon';
  if (hour >= 16 && hour < 19) return 'sunset';
  return 'night';
}

/** Get the lighting overlay style for a given time of day */
function getLightingStyle(tod: TimeOfDay): React.CSSProperties {
  switch (tod) {
    case 'morning':
      return {
        background: `
          radial-gradient(ellipse at 20% 20%, rgba(255, 210, 120, 0.12) 0%, transparent 60%),
          linear-gradient(135deg, rgba(255, 200, 100, 0.06) 0%, transparent 100%)
        `,
      };
    case 'afternoon':
      return {
        background: `
          radial-gradient(ellipse at 50% 30%, rgba(255, 255, 245, 0.04) 0%, transparent 70%)
        `,
      };
    case 'sunset':
      return {
        background: `
          radial-gradient(ellipse at 80% 20%, rgba(255, 140, 80, 0.1) 0%, transparent 50%),
          linear-gradient(180deg, rgba(255, 160, 100, 0.06) 0%, rgba(200, 100, 140, 0.06) 100%)
        `,
      };
    case 'night':
      return {
        background: `
          radial-gradient(ellipse 50% 50% at 50% 50%, rgba(255, 200, 120, 0.06) 0%, rgba(10, 8, 5, 0.35) 100%)
        `,
      };
  }
}

/** Custom hook: exposes the current time of day for other components */
export function useTimeOfDay(): TimeOfDay {
  const [tod, setTod] = useState<TimeOfDay>('afternoon');

  useEffect(() => {
    setTod(getTimeOfDay());
    const interval = setInterval(() => setTod(getTimeOfDay()), 60_000);
    return () => clearInterval(interval);
  }, []);

  return tod;
}

export default function DynamicLighting() {
  const tod = useTimeOfDay();

  return (
    <div
      className="fixed inset-0 pointer-events-none z-30"
      style={{
        ...getLightingStyle(tod),
        transition: 'background 30s ease',
        mixBlendMode: 'normal',
      }}
    />
  );
}

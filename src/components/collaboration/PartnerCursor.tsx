'use client';

// ============================================================================
// Partner Cursor — Our Infinite Notebook
// ============================================================================
// Shows partner's real-time cursor position on the canvas.
// Hand-drawn cursor SVG with name label in handwriting font.
// ============================================================================

import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import type { PartnerCursorState } from '@/types';

interface PartnerCursorProps {
  cursor: PartnerCursorState | null;
  camera: { x: number; y: number; scale: number };
}

export default function PartnerCursor({ cursor, camera }: PartnerCursorProps) {
  const [visible, setVisible] = useState(false);
  const [smoothWorldPos, setSmoothWorldPos] = useState({ x: 0, y: 0 });
  const animRef = useRef<number>(0);

  useEffect(() => {
    if (!cursor) {
      setVisible(false);
      return;
    }

    if (smoothWorldPos.x === 0 && smoothWorldPos.y === 0) {
      setSmoothWorldPos({ x: cursor.x, y: cursor.y });
    }
  }, [cursor]);

  useEffect(() => {
    if (!cursor) {
      setVisible(false);
      return;
    }

    // Check if partner was seen recently (within 15 seconds)
    const isRecent = Date.now() - cursor.lastSeen < 15_000;
    setVisible(isRecent);

    if (isRecent) {
      // Lerp smoothly toward the target position in world coordinates
      const lerp = () => {
        setSmoothWorldPos((prev) => ({
          x: prev.x + (cursor.x - prev.x) * 0.2,
          y: prev.y + (cursor.y - prev.y) * 0.2,
        }));
        animRef.current = requestAnimationFrame(lerp);
      };
      animRef.current = requestAnimationFrame(lerp);
    }

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [cursor]);

  if (!visible || !cursor) return null;

  // Convert smooth world position to screen coordinates instantly
  const screenX = smoothWorldPos.x * camera.scale + camera.x;
  const screenY = smoothWorldPos.y * camera.scale + camera.y;

  return (
    <motion.div
      className="fixed pointer-events-none z-50"
      style={{ left: screenX, top: screenY }}
      initial={{ opacity: 0, scale: 0 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0 }}
    >
      {/* Hand-drawn cursor SVG */}
      <svg width="20" height="24" viewBox="0 0 20 24" fill="none">
        <path
          d="M3 2 L3 18 L7 14 L12 20 L15 18 L10 12 L16 10 Z"
          fill="#c97a8a"
          stroke="#a0606e"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      </svg>

      {/* Name label */}
      <div
        className="absolute left-5 top-4 px-2 py-0.5 rounded-md
                   bg-[#c97a8a]/90 text-white text-xs whitespace-nowrap"
        style={{
          fontFamily: "'Caveat', cursive",
          fontSize: '13px',
          boxShadow: '0 2px 8px rgba(201, 122, 138, 0.3)',
        }}
      >
        {cursor.displayName}
      </div>

      {/* Subtle glow */}
      <div
        className="absolute -left-1 -top-1 w-6 h-6 rounded-full"
        style={{
          background: 'radial-gradient(circle, rgba(201, 122, 138, 0.2) 0%, transparent 70%)',
        }}
      />
    </motion.div>
  );
}

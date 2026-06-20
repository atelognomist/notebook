'use client';

// ============================================================================
// Presence Indicator — Our Infinite Notebook
// ============================================================================
// Subtle warm glow showing whether the partner is currently in the notebook.
// "Together now" feeling when both are present. Not intrusive.
// ============================================================================

import React from 'react';
import { motion } from 'motion/react';

interface PresenceIndicatorProps {
  partnerOnline: boolean;
  partnerName?: string;
}

export default function PresenceIndicator({ partnerOnline, partnerName }: PresenceIndicatorProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 1, duration: 0.5 }}
      className="fixed top-5 right-5 z-40 flex items-center gap-2"
    >
      {/* Candle flame / warm glow indicator */}
      <div className="relative">
        <motion.div
          className="w-2.5 h-2.5 rounded-full"
          style={{
            background: partnerOnline ? '#c9783a' : '#a09080',
          }}
          animate={partnerOnline ? {
            boxShadow: [
              '0 0 4px rgba(201, 120, 58, 0.4)',
              '0 0 12px rgba(201, 120, 58, 0.6)',
              '0 0 4px rgba(201, 120, 58, 0.4)',
            ],
          } : {}}
          transition={{
            duration: 2,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      </div>

      <span
        className="text-xs text-[#8b7a65]/70"
        style={{ fontFamily: "'Kalam', cursive" }}
      >
        {partnerOnline
          ? `${partnerName || 'Your person'} is here`
          : 'Just you for now'
        }
      </span>
    </motion.div>
  );
}

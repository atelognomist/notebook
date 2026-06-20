'use client';

// ============================================================================
// Paper Breathing — Our Infinite Notebook
// ============================================================================
// Very slow, imperceptibly small scale oscillation on the canvas container.
// Gives the sense the paper is resting on a surface that breathes.
// 8-12s cycle, organic, not mechanical.
// ============================================================================

import React from 'react';
import { motion } from 'motion/react';

interface PaperBreathingProps {
  children: React.ReactNode;
}

export default function PaperBreathing({ children }: PaperBreathingProps) {
  return (
    <motion.div
      className="w-full h-full"
      animate={{
        scale: [1, 1.0008, 1, 0.9995, 1],
      }}
      transition={{
        duration: 10,
        ease: 'easeInOut',
        repeat: Infinity,
        repeatType: 'loop',
      }}
    >
      {children}
    </motion.div>
  );
}

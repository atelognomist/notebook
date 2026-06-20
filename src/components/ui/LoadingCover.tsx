'use client';

// ============================================================================
// Loading Cover — Our Infinite Notebook
// ============================================================================
// Animated notebook cover that opens to reveal the canvas beneath.
// Plays once on first load — a warm, physical experience, not a spinner.
// ============================================================================

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface LoadingCoverProps {
  onComplete: () => void;
}

export default function LoadingCover({ onComplete }: LoadingCoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    // Start opening after a brief moment
    const openTimer = setTimeout(() => setIsOpen(true), 400);
    // Remove cover after animation completes
    const doneTimer = setTimeout(() => {
      setIsDone(true);
      onComplete();
    }, 2000);

    return () => {
      clearTimeout(openTimer);
      clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <AnimatePresence>
      {!isDone && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center"
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
        >
          {/* Right page (stays, becomes the canvas) */}
          <div className="absolute inset-0 bg-[#f5efe0]" />

          {/* Left cover page — slides away */}
          <motion.div
            className="absolute inset-0 flex items-center justify-center"
            style={{
              background: `linear-gradient(135deg, #5c3a1e 0%, #7a4f2c 40%, #6b422a 100%)`,
              transformOrigin: 'left center',
              boxShadow: '4px 0 20px rgba(0,0,0,0.3)',
            }}
            animate={{
              x: isOpen ? '-100%' : '0%',
              rotateY: isOpen ? -30 : 0,
            }}
            transition={{
              duration: 1.2,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            {/* Cover texture */}
            <div
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage: `
                  repeating-linear-gradient(
                    45deg,
                    transparent,
                    transparent 2px,
                    rgba(0,0,0,0.03) 2px,
                    rgba(0,0,0,0.03) 4px
                  )
                `,
              }}
            />

            {/* Embossed title on cover */}
            <motion.div
              className="text-center z-10"
              animate={{ opacity: isOpen ? 0 : 1 }}
              transition={{ duration: 0.4 }}
            >
              <h1
                className="text-4xl md:text-5xl text-[#c9a876] mb-3"
                style={{
                  fontFamily: "'Caveat', cursive",
                  textShadow: '0 1px 2px rgba(0,0,0,0.3), 0 -1px 1px rgba(255,255,255,0.05)',
                }}
              >
                we're one
              </h1>
              <div className="w-20 h-px bg-[#c9a876]/40 mx-auto" />
            </motion.div>

            {/* Spine shadow */}
            <div
              className="absolute right-0 top-0 bottom-0 w-8"
              style={{
                background: 'linear-gradient(90deg, transparent, rgba(0,0,0,0.2))',
              }}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

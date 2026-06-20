'use client';

// ============================================================================
// Notebook Gate — Our Infinite Notebook
// ============================================================================
// The entry experience. Not a login page — it feels like opening a notebook
// for the first time. Warm, inviting, emotional.
// ============================================================================

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuthStore } from '@/store/authStore';
import CreateNotebook from './CreateNotebook';
import JoinNotebook from './JoinNotebook';

type View = 'landing' | 'create' | 'join';

export default function NotebookGate() {
  const [view, setView] = useState<View>('landing');
  const [titleRevealed, setTitleRevealed] = useState(false);

  useEffect(() => {
    // Animate title reveal after a brief pause
    const timer = setTimeout(() => setTitleRevealed(true), 300);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      className="fixed inset-0 flex items-center justify-center overflow-hidden"
      style={{
        background: `
          radial-gradient(ellipse at 50% 40%, rgba(249, 243, 232, 1) 0%, rgba(237, 228, 208, 1) 100%)
        `,
      }}
    >
      {/* Subtle paper texture overlay */}
      <div
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='0.65' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.04'/%3E%3C/svg%3E")`,
        }}
      />

      <AnimatePresence mode="wait">
        {view === 'landing' && (
          <motion.div
            key="landing"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -30 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex flex-col items-center gap-10 p-12"
          >
            {/* Title — writes itself in */}
            <motion.h1
              className="text-5xl md:text-7xl text-[#2c1f14] text-center leading-tight"
              style={{ fontFamily: "'Caveat', cursive" }}
              initial={{ opacity: 0 }}
              animate={{ opacity: titleRevealed ? 1 : 0 }}
              transition={{ duration: 1.5 }}
            >
              <motion.span
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5, duration: 0.8 }}
              >
                we're
              </motion.span>{' '}
              <motion.span
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.1, duration: 0.8 }}
              >
                one
              </motion.span>
            </motion.h1>

            {/* Decorative line */}
            <motion.div
              className="w-32 h-px bg-[#c9783a]/40"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: 1.8, duration: 0.8 }}
            />

            {/* Subtitle */}
            <motion.p
              className="text-lg text-[#8b7a65] text-center max-w-sm"
              style={{ fontFamily: "'Kalam', cursive" }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 2.2, duration: 0.8 }}
            >
              A private place for two people to keep their memories forever
            </motion.p>

            {/* Buttons — styled as wax seals / stamps */}
            <motion.div
              className="flex flex-col sm:flex-row gap-5 mt-4"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 2.8, duration: 0.8 }}
            >
              <motion.button
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setView('create')}
                className="px-8 py-4 rounded-2xl text-lg
                         bg-[#c9783a] text-[#faf6ee]
                         shadow-lg hover:shadow-xl transition-shadow"
                style={{
                  fontFamily: "'Caveat', cursive",
                  fontSize: '22px',
                  boxShadow: '0 4px 20px rgba(201, 120, 58, 0.35), inset 0 1px 0 rgba(255,255,255,0.15)',
                }}
              >
                Begin Our Story
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setView('join')}
                className="px-8 py-4 rounded-2xl text-lg
                         bg-[#faf6ee] text-[#5c4a35]
                         border-2 border-[#c9783a]/30
                         shadow-md hover:shadow-lg transition-shadow"
                style={{
                  fontFamily: "'Caveat', cursive",
                  fontSize: '22px',
                }}
              >
                I Have a Code
              </motion.button>
            </motion.div>
          </motion.div>
        )}

        {view === 'create' && (
          <motion.div
            key="create"
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -50 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-md"
          >
            <CreateNotebook onBack={() => setView('landing')} />
          </motion.div>
        )}

        {view === 'join' && (
          <motion.div
            key="join"
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -50 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-md"
          >
            <JoinNotebook onBack={() => setView('landing')} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

'use client';

// ============================================================================
// Join Notebook — Our Infinite Notebook
// ============================================================================
// Partner flow: enter invite code + display name → join the notebook.
// ============================================================================

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { useAuthStore } from '@/store/authStore';

interface Props {
  onBack: () => void;
}

export default function JoinNotebook({ onBack }: Props) {
  const joinNotebook = useAuthStore((s) => s.joinNotebook);

  const [code, setCode] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');

  const handleJoin = () => {
    if (!code.trim() || !displayName.trim()) return;
    setError('');

    const success = joinNotebook(code.trim(), displayName.trim());
    if (!success) {
      setError('That code doesn\u2019t seem right, or the notebook is already full');
    }
  };

  return (
    <div className="p-8 rounded-3xl bg-[#faf6ee] border border-[#e0d5c4] shadow-xl">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex flex-col gap-6"
      >
        <button
          onClick={onBack}
          className="self-start text-[#8b7a65] hover:text-[#5c4a35] text-sm"
          style={{ fontFamily: "'Kalam', cursive" }}
        >
          ← go back
        </button>

        <h2
          className="text-3xl text-[#2c1f14] text-center"
          style={{ fontFamily: "'Caveat', cursive" }}
        >
          Join your person&apos;s notebook
        </h2>

        <p
          className="text-[#8b7a65] text-center text-sm"
          style={{ fontFamily: "'Kalam', cursive" }}
        >
          Enter the secret code they shared with you
        </p>

        {/* Code input */}
        <input
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Enter code..."
          maxLength={6}
          className="w-full px-4 py-3 rounded-xl bg-transparent text-center
                   border-b-2 border-[#c9783a]/30 focus:border-[#c9783a]
                   text-[#c9783a] text-3xl tracking-[0.3em] outline-none transition-colors
                   placeholder:text-[#c4b8a0] placeholder:text-xl placeholder:tracking-normal"
          style={{ fontFamily: "'Patrick Hand', cursive" }}
          autoFocus
        />

        {/* Name input */}
        <input
          type="text"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="What should we call you?"
          maxLength={30}
          className="w-full px-4 py-3 rounded-xl bg-transparent
                   border-b-2 border-[#c9783a]/30 focus:border-[#c9783a]
                   text-[#2c1f14] text-xl outline-none transition-colors
                   placeholder:text-[#c4b8a0]"
          style={{ fontFamily: "'Caveat', cursive" }}
          onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
        />

        {/* Error message — warm, not harsh */}
        {error && (
          <motion.p
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-[#c9783a] text-center text-sm"
            style={{ fontFamily: "'Kalam', cursive" }}
          >
            {error}
          </motion.p>
        )}

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={handleJoin}
          disabled={!code.trim() || !displayName.trim()}
          className="px-6 py-3 rounded-xl bg-[#c9783a] text-[#faf6ee]
                   disabled:opacity-40 disabled:cursor-not-allowed
                   shadow-md text-lg transition-opacity"
          style={{ fontFamily: "'Caveat', cursive", fontSize: '20px' }}
        >
          Join the Notebook
        </motion.button>
      </motion.div>
    </div>
  );
}

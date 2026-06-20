'use client';

// ============================================================================
// Create Notebook — Our Infinite Notebook
// ============================================================================
// Owner flow: set display name → generate invite code → share with partner.
// ============================================================================

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { useAuthStore } from '@/store/authStore';

interface Props {
  onBack: () => void;
}

export default function CreateNotebook({ onBack }: Props) {
  const createNotebook = useAuthStore((s) => s.createNotebook);
  const inviteCode = useAuthStore((s) => s.inviteCode);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const [displayName, setDisplayName] = useState('');
  const [step, setStep] = useState<'name' | 'code'>('name');
  const [copied, setCopied] = useState(false);

  const handleCreate = () => {
    if (!displayName.trim()) return;
    createNotebook(displayName.trim());
    setStep('code');
  };

  const handleCopy = async () => {
    if (inviteCode) {
      await navigator.clipboard.writeText(inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="p-8 rounded-3xl bg-[#faf6ee] border border-[#e0d5c4] shadow-xl">
      {step === 'name' ? (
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
            What should we call you?
          </h2>

          <p
            className="text-[#8b7a65] text-center text-sm"
            style={{ fontFamily: "'Kalam', cursive" }}
          >
            This is how your person will see you in the notebook
          </p>

          {/* Name input styled as writing on paper */}
          <div className="relative">
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name..."
              maxLength={30}
              className="w-full px-4 py-3 rounded-xl bg-transparent
                       border-b-2 border-[#c9783a]/30 focus:border-[#c9783a]
                       text-[#2c1f14] text-xl outline-none transition-colors
                       placeholder:text-[#c4b8a0]"
              style={{ fontFamily: "'Caveat', cursive" }}
              onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              autoFocus
            />
            <div className="absolute bottom-0 left-0 right-0 h-px bg-[#d4c8b4]" />
          </div>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleCreate}
            disabled={!displayName.trim()}
            className="px-6 py-3 rounded-xl bg-[#c9783a] text-[#faf6ee]
                     disabled:opacity-40 disabled:cursor-not-allowed
                     shadow-md text-lg transition-opacity"
            style={{ fontFamily: "'Caveat', cursive", fontSize: '20px' }}
          >
            Create Our Notebook
          </motion.button>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', damping: 20 }}
          className="flex flex-col items-center gap-6"
        >
          <h2
            className="text-3xl text-[#2c1f14] text-center"
            style={{ fontFamily: "'Caveat', cursive" }}
          >
            Your secret code
          </h2>

          <p
            className="text-[#8b7a65] text-center text-sm"
            style={{ fontFamily: "'Kalam', cursive" }}
          >
            Share this code with your person — only they can use it
          </p>

          {/* Invite code display — styled as a stamp */}
          <motion.div
            initial={{ rotate: -3 }}
            animate={{ rotate: 0 }}
            className="relative px-8 py-5 rounded-xl border-2 border-dashed border-[#c9783a]
                     bg-[#fdf8f0]"
          >
            <span
              className="text-4xl tracking-[0.3em] text-[#c9783a] font-bold select-all"
              style={{ fontFamily: "'Patrick Hand', cursive" }}
            >
              {inviteCode}
            </span>
          </motion.div>

          {/* Copy button styled as a small stamp */}
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleCopy}
            className="px-5 py-2 rounded-lg bg-[#ede4d0] text-[#5c4a35]
                     hover:bg-[#e0d5c4] transition-colors text-sm"
            style={{ fontFamily: "'Kalam', cursive" }}
          >
            {copied ? '✓ Copied!' : '📋 Copy code'}
          </motion.button>

          {/* Proceed to notebook */}
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="mt-2 px-8 py-3 rounded-xl bg-[#c9783a] text-[#faf6ee]
                     shadow-lg text-lg"
            style={{ fontFamily: "'Caveat', cursive", fontSize: '20px' }}
          >
            Open Our Notebook
          </motion.button>
        </motion.div>
      )}
    </div>
  );
}

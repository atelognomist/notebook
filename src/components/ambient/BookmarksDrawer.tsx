'use client';

// ============================================================================
// Bookmarks Drawer — Our Infinite Notebook
// ============================================================================
// Slide-out notebook table of contents. Styled as a vintage paper index inside
// a leather binder. Handles checkpoint creation, listing, smooth teleportation.
// ============================================================================

import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useCanvasStore } from '@/store/canvasStore';
import type { Checkpoint } from '@/types';

export default function BookmarksDrawer() {
  const checkpoints = useCanvasStore((s) => s.checkpoints);
  const addCheckpoint = useCanvasStore((s) => s.addCheckpoint);
  const removeCheckpoint = useCanvasStore((s) => s.removeCheckpoint);
  const animateCameraTo = useCanvasStore((s) => s.animateCameraTo);

  const [isOpen, setIsOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [newCheckpointName, setNewCheckpointName] = useState('');

  const handleSaveView = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    if (!newCheckpointName.trim()) return;
    addCheckpoint(newCheckpointName.trim());
    setNewCheckpointName('');
    setIsAdding(false);
  }, [newCheckpointName, addCheckpoint]);

  const handleJump = useCallback((checkpoint: Checkpoint) => {
    animateCameraTo(checkpoint.camera);
    // Optional: close drawer on small screens, keep open for desktop
  }, [animateCameraTo]);

  const formatTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return '';
    }
  };

  return (
    <>
      {/* Hanging Leather Bookmark Trigger */}
      <div 
        className="fixed top-0 right-12 z-40 cursor-pointer pointer-events-auto"
        onClick={() => setIsOpen(!isOpen)}
      >
        <motion.div
          className="w-10 h-24 bg-[#8b6b4a] shadow-md flex flex-col items-center justify-end pb-3 hover:pb-4 transition-all"
          style={{
            borderRadius: '0 0 4px 4px',
            border: '1px solid #705335',
            boxShadow: '0 4px 10px rgba(0,0,0,0.3)',
          }}
          whileHover={{ y: 5 }}
          whileTap={{ y: 2 }}
        >
          {/* Decorative brass rivet */}
          <div className="w-2.5 h-2.5 rounded-full bg-[#d4af37] border border-[#a88528] mb-8" />
          
          {/* Vertical rotated text */}
          <span 
            className="text-[10px] text-[#faf8f2] tracking-widest font-bold uppercase pointer-events-none select-none"
            style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
          >
            Remember
          </span>
        </motion.div>
      </div>

      {/* Drawer Overlay */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Click outside backdrop to close */}
            <div 
              className="fixed inset-0 z-40 bg-black/10 pointer-events-auto" 
              onClick={() => setIsOpen(false)}
            />

            {/* Slide-out Paper Card */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              className="fixed top-0 right-0 h-screen w-80 z-50 pointer-events-auto flex flex-row"
              style={{
                boxShadow: '-10px 0 30px rgba(44, 31, 20, 0.25)',
              }}
            >
              {/* Leather Spine border */}
              <div 
                className="w-4 h-full bg-[#5c442c]"
                style={{
                  background: 'linear-gradient(90deg, #42301f 0%, #5c442c 40%, #705335 100%)',
                  boxShadow: 'inset -2px 0 5px rgba(0,0,0,0.4)'
                }}
              />

              {/* Lined Paper sheet */}
              <div 
                className="flex-1 h-full bg-[#fbf9f3] p-6 flex flex-col relative"
                style={{
                  backgroundImage: 'radial-gradient(circle at 10px 10px, rgba(120, 100, 80, 0.05) 0%, transparent 100%)',
                  borderLeft: '1px solid rgba(139, 107, 74, 0.2)'
                }}
              >
                {/* Vintage Title */}
                <h2 
                  className="text-3xl text-[#2c1f14] font-semibold text-center mt-6 mb-2"
                  style={{ fontFamily: "'Caveat', cursive" }}
                >
                  Remember
                </h2>
                <p 
                  className="text-[11px] text-[#8b7a65] text-center italic mb-6 border-b border-[#c4b8a0]/30 pb-4"
                  style={{ fontFamily: "'Caveat', cursive" }}
                >
                  Save and return to our special places
                </p>

                {/* Bookmark List (Scrollable Lined Notebook area) */}
                <div className="flex-1 overflow-y-auto pr-1 flex flex-col gap-1 select-none scrollbar-pencil">
                  {checkpoints.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
                      <p 
                        className="text-lg text-[#8b7a65] italic"
                        style={{ fontFamily: "'Caveat', cursive" }}
                      >
                        No bookmarks saved yet.
                      </p>
                      <p 
                        className="text-[12px] text-[#a89680] mt-1"
                        style={{ fontFamily: "'Caveat', cursive" }}
                      >
                        Fly to a nice spot and tag it below!
                      </p>
                    </div>
                  ) : (
                    checkpoints.map((cp) => (
                      <motion.div
                        key={cp.id}
                        className="group flex items-center justify-between py-2.5 px-3 rounded-lg border border-transparent hover:border-[#c4b8a0]/35 hover:bg-[#faf6eb] cursor-pointer transition-all"
                        onClick={() => handleJump(cp)}
                        whileHover={{ x: -3 }}
                      >
                        <div className="flex flex-col min-w-0 pr-2">
                          <span 
                            className="text-lg text-[#3a2818] font-medium leading-tight truncate"
                            style={{ fontFamily: "'Caveat', cursive" }}
                          >
                            {cp.name}
                          </span>
                          <span 
                            className="text-[10px] text-[#a89680]"
                          >
                            {formatTime(cp.timestamp)}
                          </span>
                        </div>

                        {/* Delete button */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            removeCheckpoint(cp.id);
                          }}
                          className="opacity-0 group-hover:opacity-60 hover:opacity-100 p-1.5 rounded-full hover:bg-[#ebdcc8]/50 text-[#8b5c5c] hover:text-[#c0392b] transition-all cursor-pointer"
                          title="Delete bookmark"
                        >
                          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            <line x1="10" y1="11" x2="10" y2="17" />
                            <line x1="14" y1="11" x2="14" y2="17" />
                          </svg>
                        </button>
                      </motion.div>
                    ))
                  )}
                </div>

                {/* Save view footer drawer */}
                <div className="mt-4 pt-4 border-t border-[#c4b8a0]/40 flex flex-col gap-2">
                  <AnimatePresence mode="wait">
                    {!isAdding ? (
                      <motion.button
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 5 }}
                        onClick={() => setIsAdding(true)}
                        className="w-full py-2.5 px-4 rounded-xl text-center text-md font-bold text-[#faf8f2] cursor-pointer"
                        style={{
                          background: 'linear-gradient(135deg, #a88550 0%, #8b6b4a 100%)',
                          boxShadow: '0 2px 8px rgba(139, 107, 74, 0.4), inset 0 1px 0 rgba(255,255,255,0.1)',
                          border: '1px solid #705335',
                        }}
                        whileHover={{ scale: 1.02, filter: 'brightness(1.1)' }}
                        whileTap={{ scale: 0.98 }}
                      >
                        + Tag Current View
                      </motion.button>
                    ) : (
                      <motion.form
                        initial={{ opacity: 0, scaleY: 0.8 }}
                        animate={{ opacity: 1, scaleY: 1 }}
                        exit={{ opacity: 0, scaleY: 0.8 }}
                        onSubmit={handleSaveView}
                        className="flex flex-col gap-2 p-3 bg-[#faf6eb] rounded-xl border border-[#c4b8a0]/40"
                      >
                        <label 
                          className="text-[11px] font-bold text-[#8b7a65] uppercase tracking-wider"
                        >
                          Bookmark Name
                        </label>
                        <input
                          type="text"
                          required
                          autoFocus
                          placeholder="e.g. Secret Sunset Corner"
                          value={newCheckpointName}
                          onChange={(e) => setNewCheckpointName(e.target.value)}
                          className="w-full py-1.5 px-2 bg-transparent text-lg text-[#2c1f14] border-b border-[#c4b8a0] focus:border-[#8b6b4a] outline-none"
                          style={{ fontFamily: "'Caveat', cursive" }}
                        />
                        <div className="flex gap-2 justify-end mt-2">
                          <button
                            type="button"
                            onClick={() => {
                              setIsAdding(false);
                              setNewCheckpointName('');
                            }}
                            className="px-3 py-1 text-[11px] text-[#8b7a65] hover:text-[#2c1f14] font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="px-4 py-1 text-[11px] bg-[#8b6b4a] hover:bg-[#705335] text-[#faf8f2] font-semibold rounded-md shadow-sm cursor-pointer"
                          >
                            Save
                          </button>
                        </div>
                      </motion.form>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

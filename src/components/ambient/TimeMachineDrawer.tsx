'use client';

// ============================================================================
// Time Machine Drawer — Our Infinite Notebook
// ============================================================================
// Slide-out parchment timeline of recent history.
// Lets users time-travel and roll back to any state.
// ============================================================================

import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useCanvasStore } from '@/store/canvasStore';
import type { HistoryItem } from '@/types';

export default function TimeMachineDrawer() {
  const historyLog = useCanvasStore((s) => s.historyLog);
  const rollbackTo = useCanvasStore((s) => s.rollbackTo);

  const [isOpen, setIsOpen] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const formatTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      const diffMs = Date.now() - d.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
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

  const handleRollback = useCallback(async (id: string) => {
    await rollbackTo(id);
    setConfirmId(null);
    setIsOpen(false);
  }, [rollbackTo]);

  return (
    <>
      {/* Hanging Antique Clock Trigger Icon */}
      <div 
        className="fixed top-0 left-16 z-40 cursor-pointer pointer-events-auto"
        onClick={() => setIsOpen(!isOpen)}
      >
        <motion.div
          className="flex items-center justify-center p-2 pt-3 rounded-b-xl"
          whileHover={{ y: 6 }}
          whileTap={{ y: 2 }}
          style={{
            background: 'rgba(250, 248, 242, 0.65)',
            backdropFilter: 'blur(8px)',
            border: '1px solid rgba(139, 107, 74, 0.25)',
            borderTop: 'none',
            boxShadow: '0 4px 10px rgba(44, 31, 20, 0.12)',
          }}
          title="Chronicle of Us (Time Travel)"
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-[#5c4a35]" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" strokeWidth="1" opacity="0.4" />
          </svg>
        </motion.div>
      </div>

      {/* Drawer Overlay */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Click outside backdrop to close */}
            <div 
              className="fixed inset-0 z-40 bg-black/15 pointer-events-auto" 
              onClick={() => {
                setIsOpen(false);
                setConfirmId(null);
              }}
            />

            {/* Slide-out Parchment Scroll (Left Side) */}
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              className="fixed top-0 left-0 h-screen w-80 z-50 pointer-events-auto flex flex-row-reverse"
              style={{
                boxShadow: '10px 0 30px rgba(44, 31, 20, 0.22)',
              }}
            >
              {/* Leather Spine border */}
              <div 
                className="w-4 h-full bg-[#5c442c]"
                style={{
                  background: 'linear-gradient(270deg, #42301f 0%, #5c442c 40%, #705335 100%)',
                  boxShadow: 'inset 2px 0 5px rgba(0,0,0,0.4)'
                }}
              />

              {/* Lined Paper sheet */}
              <div 
                className="flex-1 h-full bg-[#fcfaf5] p-6 flex flex-col relative"
                style={{
                  backgroundImage: 'radial-gradient(circle at 10px 10px, rgba(120, 100, 80, 0.04) 0%, transparent 100%)',
                  borderRight: '1px solid rgba(139, 107, 74, 0.18)'
                }}
              >
                {/* Vintage Title */}
                <h2 
                  className="text-3xl text-[#2c1f14] font-semibold text-center mt-6 mb-1"
                  style={{ fontFamily: "'Caveat', cursive" }}
                >
                  Chronicle of Us
                </h2>
                <p 
                  className="text-[12px] text-[#8b7a65] text-center italic mb-6 border-b border-[#c4b8a0]/30 pb-4"
                  style={{ fontFamily: "'Caveat', cursive" }}
                >
                  Travel back to our earlier moments
                </p>

                {/* History Timeline Log */}
                <div className="flex-1 overflow-y-auto pl-1 pr-1 flex flex-col gap-3 select-none scrollbar-pencil">
                  {historyLog.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
                      <p 
                        className="text-lg text-[#8b7a65] italic"
                        style={{ fontFamily: "'Caveat', cursive" }}
                      >
                        No history recorded yet.
                      </p>
                      <p 
                        className="text-[12px] text-[#a89680] mt-1"
                        style={{ fontFamily: "'Caveat', cursive" }}
                      >
                        Draw or write something to start our journal!
                      </p>
                    </div>
                  ) : (
                    <div className="relative flex flex-col gap-4 border-l border-[#c4b8a0]/40 pl-4 ml-2.5">
                      {historyLog.map((item, index) => {
                        const isConfirming = confirmId === item.id;
                        return (
                          <motion.div
                            key={item.id}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: index * 0.02 }}
                            className="relative group flex flex-col gap-1 p-2 rounded-lg border border-transparent hover:border-[#c4b8a0]/30 hover:bg-[#faf7ee] transition-all"
                          >
                            {/* Timeline node bullet */}
                            <div 
                              className="absolute -left-[21.5px] top-4.5 w-2.5 h-2.5 rounded-full border border-[#8b6b4a]"
                              style={{
                                background: index === 0 ? '#c9783a' : '#fcfaf5',
                                boxShadow: index === 0 ? '0 0 6px #c9783a' : 'none'
                              }}
                            />

                            <div className="flex justify-between items-start">
                              <span 
                                className="text-md text-[#3a2818] font-medium leading-tight pr-2"
                                style={{ fontFamily: "'Kalam', cursive" }}
                              >
                                {item.description}
                              </span>
                              <span className="text-[9px] text-[#a89680] shrink-0 pt-0.5">
                                {formatTime(item.timestamp)}
                              </span>
                            </div>

                            <div className="flex items-center justify-between mt-1 text-[11px] text-[#8b7a65]">
                              <span>by {item.userName}</span>

                              <AnimatePresence mode="wait">
                                {!isConfirming ? (
                                  <button
                                    onClick={() => setConfirmId(item.id)}
                                    className="opacity-0 group-hover:opacity-100 px-2 py-0.5 rounded bg-[#ebdcc8]/50 text-[#8b6b4a] hover:text-[#5c442c] hover:bg-[#ebdcc8] font-bold cursor-pointer transition-all"
                                  >
                                    Rollback
                                  </button>
                                ) : (
                                  <motion.div
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.95 }}
                                    className="flex gap-1.5 z-10"
                                  >
                                    <button
                                      onClick={() => handleRollback(item.id)}
                                      className="px-2 py-0.5 rounded bg-[#c9783a] text-white hover:bg-[#a85f2a] font-bold cursor-pointer transition-colors text-[10px]"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      onClick={() => setConfirmId(null)}
                                      className="px-1.5 py-0.5 rounded bg-gray-200 text-gray-600 hover:bg-gray-300 font-medium cursor-pointer transition-colors text-[10px]"
                                    >
                                      No
                                    </button>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

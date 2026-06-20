'use client';

// ============================================================================
// Toast Notifications — Our Infinite Notebook
// ============================================================================
// Non-intrusive notifications styled as small folded paper notes.
// Not SaaS toasts — warm, handmade aesthetic.
// ============================================================================

import React, { createContext, useContext, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface Toast {
  id: string;
  message: string;
  duration?: number;
}

interface ToastContextType {
  showToast: (message: string, duration?: number) => void;
}

const ToastContext = createContext<ToastContextType>({ showToast: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((message: string, duration: number = 3000) => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev, { id, message, duration }]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      {/* Toast container */}
      <div className="fixed top-6 right-6 z-[70] flex flex-col gap-3">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, x: 60, rotate: 3 }}
              animate={{ opacity: 1, x: 0, rotate: -1 }}
              exit={{ opacity: 0, x: 60, rotate: 5 }}
              transition={{ type: 'spring', damping: 20, stiffness: 200 }}
              className="px-5 py-3 rounded-xl bg-[#faf6ee] border border-[#e0d5c4]
                       shadow-lg max-w-xs text-[#5c4a35] text-sm"
              style={{
                fontFamily: "'Kalam', cursive",
                boxShadow: '0 4px 20px rgba(92, 74, 53, 0.15)',
              }}
            >
              {toast.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

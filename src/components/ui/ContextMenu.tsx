'use client';

// ============================================================================
// Context Menu — Our Infinite Notebook
// ============================================================================
// Right-click context menu for canvas elements.
// Styled as a small paper card, not a standard OS context menu.
// ============================================================================

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useCanvasStore } from '@/store/canvasStore';

interface ContextMenuProps {
  x: number;
  y: number;
  elementId: string;
  isOpen: boolean;
  onClose: () => void;
}

export default function ContextMenu({ x, y, elementId, isOpen, onClose }: ContextMenuProps) {
  const bringToFront = useCanvasStore((s) => s.bringToFront);
  const sendToBack = useCanvasStore((s) => s.sendToBack);
  const removeElement = useCanvasStore((s) => s.removeElement);
  const elements = useCanvasStore((s) => s.elements);
  const addElement = useCanvasStore((s) => s.addElement);

  const handleAction = (action: string) => {
    switch (action) {
      case 'front':
        bringToFront(elementId);
        break;
      case 'back':
        sendToBack(elementId);
        break;
      case 'duplicate': {
        const el = elements.get(elementId);
        if (el) {
          const dup = { ...el, id: crypto.randomUUID(), x: el.x + 20, y: el.y + 20 };
          addElement(dup);
        }
        break;
      }
      case 'delete':
        removeElement(elementId);
        break;
    }
    onClose();
  };

  const menuItems = [
    { key: 'front', label: '↑ Bring to front', icon: '⬆' },
    { key: 'back', label: '↓ Send to back', icon: '⬇' },
    { key: 'duplicate', label: '✦ Duplicate', icon: '📋' },
    { key: 'delete', label: '✕ Remove', icon: '🗑', danger: true },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop to close */}
          <div
            className="fixed inset-0 z-[60]"
            onClick={onClose}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: -5 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -5 }}
            transition={{ duration: 0.15 }}
            className="fixed z-[61] min-w-[160px] py-2 rounded-xl
                     bg-[#faf6ee] border border-[#e0d5c4]
                     shadow-xl overflow-hidden"
            style={{
              left: `${x}px`,
              top: `${y}px`,
              fontFamily: "'Kalam', cursive",
              boxShadow: '0 8px 30px rgba(92, 74, 53, 0.2)',
            }}
          >
            {menuItems.map((item) => (
              <button
                key={item.key}
                onClick={() => handleAction(item.key)}
                className={`w-full text-left px-4 py-2 text-sm transition-colors
                  ${item.danger
                    ? 'text-[#c9783a] hover:bg-[#c9783a]/10'
                    : 'text-[#5c4a35] hover:bg-[#ede4d0]'
                  }`}
              >
                {item.label}
              </button>
            ))}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

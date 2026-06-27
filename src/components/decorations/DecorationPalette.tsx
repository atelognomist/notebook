'use client';

// ============================================================================
// Decoration Palette — Our Infinite Notebook
// ============================================================================
// Panel showing all available decorative elements organized by category.
// Elements can be dragged onto the canvas.
// ============================================================================

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useCanvasStore } from '@/store/canvasStore';
import { useAuthStore } from '@/store/authStore';
import type { DecorationCategory, DecorationElement as DecorationType } from '@/types';
import stickersMetadata from './stickers_metadata.json';

// --- SVG Decoration Assets ---
// Hand-drawn aesthetic with slightly imperfect paths

const DECORATIONS: Record<DecorationCategory, { name: string; svg: string; w: number; h: number }[]> = {
  'washi-tape': [
    {
      name: 'Floral Tape',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 40"><rect width="200" height="40" fill="#e8d5c4" opacity="0.85"/><circle cx="30" cy="20" r="6" fill="#d4a0a0" opacity="0.6"/><circle cx="70" cy="15" r="5" fill="#a0c4a0" opacity="0.6"/><circle cx="110" cy="22" r="7" fill="#d4a0a0" opacity="0.5"/><circle cx="150" cy="18" r="5" fill="#a0c4a0" opacity="0.6"/><circle cx="185" cy="20" r="6" fill="#d4a0a0" opacity="0.5"/><line x1="0" y1="0" x2="200" y2="0" stroke="#c4a88a" stroke-width="0.5" opacity="0.3"/><line x1="0" y1="40" x2="200" y2="40" stroke="#c4a88a" stroke-width="0.5" opacity="0.3"/></svg>`,
      w: 200, h: 40,
    },
    {
      name: 'Striped Tape',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 40"><rect width="200" height="40" fill="#c9d4e8" opacity="0.8"/><line x1="10" y1="0" x2="10" y2="40" stroke="#8ba0c4" stroke-width="2" opacity="0.3"/><line x1="30" y1="0" x2="30" y2="40" stroke="#8ba0c4" stroke-width="2" opacity="0.3"/><line x1="50" y1="0" x2="50" y2="40" stroke="#8ba0c4" stroke-width="2" opacity="0.3"/><line x1="70" y1="0" x2="70" y2="40" stroke="#8ba0c4" stroke-width="2" opacity="0.3"/><line x1="90" y1="0" x2="90" y2="40" stroke="#8ba0c4" stroke-width="2" opacity="0.3"/><line x1="110" y1="0" x2="110" y2="40" stroke="#8ba0c4" stroke-width="2" opacity="0.3"/><line x1="130" y1="0" x2="130" y2="40" stroke="#8ba0c4" stroke-width="2" opacity="0.3"/><line x1="150" y1="0" x2="150" y2="40" stroke="#8ba0c4" stroke-width="2" opacity="0.3"/><line x1="170" y1="0" x2="170" y2="40" stroke="#8ba0c4" stroke-width="2" opacity="0.3"/><line x1="190" y1="0" x2="190" y2="40" stroke="#8ba0c4" stroke-width="2" opacity="0.3"/></svg>`,
      w: 200, h: 40,
    },
  ],
  'paper-clip': [
    {
      name: 'Silver Clip',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 80"><path d="M8 5 Q5 5 5 10 L5 65 Q5 75 15 75 Q25 75 25 65 L25 18 Q25 12 20 12 L20 60 Q20 65 15 65 Q10 65 10 60 L10 15" fill="none" stroke="#b0b0b0" stroke-width="2.5" stroke-linecap="round"/></svg>`,
      w: 30, h: 80,
    },
    {
      name: 'Gold Clip',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 80"><path d="M8 5 Q5 5 5 10 L5 65 Q5 75 15 75 Q25 75 25 65 L25 18 Q25 12 20 12 L20 60 Q20 65 15 65 Q10 65 10 60 L10 15" fill="none" stroke="#c9a83a" stroke-width="2.5" stroke-linecap="round"/></svg>`,
      w: 30, h: 80,
    },
  ],
  'sticker': stickersMetadata,
  'doodle': [
    {
      name: 'Underline Swirl',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 30"><path d="M5 20 Q40 5 75 18 Q110 30 145 15" fill="none" stroke="#2c1f14" stroke-width="1.5" stroke-linecap="round" opacity="0.6"/></svg>`,
      w: 150, h: 30,
    },
    {
      name: 'Circle',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 70 70"><ellipse cx="35" cy="35" rx="30" ry="28" fill="none" stroke="#2c1f14" stroke-width="1.5" stroke-dasharray="3,4" opacity="0.5" transform="rotate(-5, 35, 35)"/></svg>`,
      w: 70, h: 70,
    },
  ],
  'arrow': [
    {
      name: 'Curved Arrow',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><path d="M10 40 Q30 5 70 15 L90 20" fill="none" stroke="#2c1f14" stroke-width="2" stroke-linecap="round" opacity="0.7"/><path d="M82 12 L90 20 L80 25" fill="none" stroke="#2c1f14" stroke-width="2" stroke-linecap="round" opacity="0.7"/></svg>`,
      w: 100, h: 50,
    },
  ],
  'highlight': [
    {
      name: 'Yellow Highlight',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 25"><rect x="2" y="3" width="176" height="19" rx="3" fill="#f7e98e" opacity="0.5" transform="rotate(-1, 90, 12)"/></svg>`,
      w: 180, h: 25,
    },
    {
      name: 'Pink Highlight',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 25"><rect x="2" y="3" width="176" height="19" rx="3" fill="#f5b7c5" opacity="0.45" transform="rotate(0.5, 90, 12)"/></svg>`,
      w: 180, h: 25,
    },
  ],
  'scribble': [
    {
      name: 'Asterisk',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30"><line x1="15" y1="3" x2="15" y2="27" stroke="#c9783a" stroke-width="2" stroke-linecap="round"/><line x1="3" y1="15" x2="27" y2="15" stroke="#c9783a" stroke-width="2" stroke-linecap="round"/><line x1="6" y1="6" x2="24" y2="24" stroke="#c9783a" stroke-width="2" stroke-linecap="round"/><line x1="24" y1="6" x2="6" y2="24" stroke="#c9783a" stroke-width="2" stroke-linecap="round"/></svg>`,
      w: 30, h: 30,
    },
    {
      name: 'Checkbox',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30"><rect x="3" y="3" width="24" height="24" rx="2" fill="none" stroke="#2c1f14" stroke-width="1.5" opacity="0.6"/><path d="M8 16 L13 21 L23 9" fill="none" stroke="#3d5c1a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="0.7"/></svg>`,
      w: 30, h: 30,
    },
  ],
};

const CATEGORY_LABELS: Record<DecorationCategory, string> = {
  'washi-tape': '🎀 Washi Tape',
  'paper-clip': '📎 Paper Clips',
  'sticker': '⭐ Stickers',
  'doodle': '✏️ Doodles',
  'arrow': '➡️ Arrows',
  'highlight': '🖍️ Highlights',
  'scribble': '📝 Scribbles',
};

interface DecorationPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function DecorationPalette({ isOpen, onClose }: DecorationPaletteProps) {
  const addElement = useCanvasStore((s) => s.addElement);
  const camera = useCanvasStore((s) => s.camera);
  const viewportSize = useCanvasStore((s) => s.viewportSize);
  const memberId = useAuthStore((s) => s.memberId);
  const [activeCategory, setActiveCategory] = useState<DecorationCategory>('sticker');

  const placeDecoration = (item: { name: string; svg: string; w: number; h: number }, category: DecorationCategory) => {
    // Place in the center of the current viewport
    const worldCenterX = (-camera.x + viewportSize.width / 2) / camera.scale;
    const worldCenterY = (-camera.y + viewportSize.height / 2) / camera.scale;

    const element: DecorationType = {
      id: crypto.randomUUID(),
      type: 'decoration',
      x: worldCenterX - item.w / 2,
      y: worldCenterY - item.h / 2,
      rotation: (Math.random() - 0.5) * 10, // Slight random rotation for organic feel
      scaleX: 1,
      scaleY: 1,
      zIndex: 0,
      decorationType: category,
      svgContent: item.svg,
      width: item.w,
      height: item.h,
      flipX: false,
      flipY: false,
      createdBy: memberId || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    addElement(element);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.95 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 
                     bg-[#faf6ee] rounded-2xl shadow-2xl border border-[#e0d5c4]
                     p-4 w-[420px] max-w-[95vw] max-h-[400px] overflow-hidden"
          style={{ boxShadow: '0 8px 40px rgba(92, 74, 53, 0.25)' }}
        >
          {/* Category tabs */}
          <div className="flex flex-wrap gap-1 mb-3 pb-3 border-b border-[#e0d5c4]">
            {(Object.keys(DECORATIONS) as DecorationCategory[]).map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-2 py-1 rounded-lg text-xs transition-all
                  ${activeCategory === cat
                    ? 'bg-[#c9783a] text-white shadow-sm'
                    : 'bg-[#ede4d0] text-[#5c4a35] hover:bg-[#e0d5c4]'
                  }`}
                style={{ fontFamily: "'Caveat', cursive", fontSize: '14px' }}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          {/* Decoration items grid */}
          <div className="grid grid-cols-3 gap-3 overflow-y-auto max-h-[260px] pr-1">
            {DECORATIONS[activeCategory].map((item, idx) => (
              <button
                key={idx}
                onClick={() => placeDecoration(item, activeCategory)}
                className="group flex flex-col items-center gap-1 p-3 rounded-xl
                         bg-white border border-[#e8ddd0] hover:border-[#c9783a]
                         hover:shadow-md transition-all hover:scale-105 active:scale-95"
              >
                <div className="w-full h-12 flex items-center justify-center">
                  {item.svg.startsWith('<svg') ? (
                    <div
                      className="w-full h-full flex items-center justify-center"
                      dangerouslySetInnerHTML={{ __html: item.svg }}
                    />
                  ) : (
                    <img
                      src={item.svg}
                      alt={item.name}
                      className="max-w-full max-h-full object-contain pointer-events-none"
                    />
                  )}
                </div>
                <span
                  className="text-[11px] text-[#8b7a65]"
                  style={{ fontFamily: "'Caveat', cursive" }}
                >
                  {item.name}
                </span>
              </button>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export { DECORATIONS };

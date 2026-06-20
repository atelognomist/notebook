'use client';

// ============================================================================
// Font Picker — Our Infinite Notebook
// ============================================================================
// Curated handwriting font selector with live preview.
// ============================================================================

import React from 'react';
import { NOTEBOOK_FONTS } from '@/types';

interface FontPickerProps {
  selectedFont: string;
  onSelectFont: (font: string) => void;
}

export default function FontPicker({ selectedFont, onSelectFont }: FontPickerProps) {
  return (
    <div className="flex flex-col gap-1 p-2 bg-[#faf6ee] rounded-xl border border-[#e0d5c4] shadow-lg w-56">
      {NOTEBOOK_FONTS.map((font) => (
        <button
          key={font.name}
          onClick={() => onSelectFont(font.name)}
          className={`text-left px-3 py-2 rounded-lg transition-all text-sm
            ${selectedFont === font.name
              ? 'bg-[#c9783a]/15 text-[#2c1f14] border border-[#c9783a]/30'
              : 'hover:bg-[#ede4d0] text-[#5c4a35]'
            }`}
          style={{ fontFamily: `'${font.name}', cursive`, fontSize: '18px' }}
        >
          {font.label}
        </button>
      ))}
    </div>
  );
}

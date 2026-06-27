'use client';

// ============================================================================
// Stationery Toolbar — Our Infinite Notebook
// ============================================================================
// Physical stationery kit aesthetic. Tools appear as real objects.
// Warm wood-grain background, drawer slide animation.
// ============================================================================

import React, { useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useDrawingStore, WARM_INK_PALETTE } from '@/store/drawingStore';
import { useCanvasStore } from '@/store/canvasStore';
import { useAuthStore } from '@/store/authStore';
import DecorationPalette from '@/components/decorations/DecorationPalette';
import FontPicker from '@/components/text/FontPicker';
import type { ActiveTool, TextElement, PolaroidElement, ImageElement } from '@/types';

// Tool icon components — illustrated to look like real objects
const ToolIcons: Record<string, React.ReactNode> = {
  pen: (
    <svg viewBox="0 0 32 32" className="w-7 h-7">
      <path d="M8 28 L6 26 L22 6 L24 4 Q26 2 28 4 L28 4 Q30 6 28 8 L26 10 Z" fill="#2c1f14" opacity="0.9"/>
      <path d="M6 26 L4 30 L8 28 Z" fill="#c9783a"/>
      <path d="M22 6 L26 10" stroke="#5c4a35" strokeWidth="0.5" fill="none"/>
    </svg>
  ),
  pencil: (
    <svg viewBox="0 0 32 32" className="w-7 h-7">
      <rect x="9" y="2" width="6" height="22" rx="1" fill="#f5d76e" transform="rotate(15, 12, 13)"/>
      <polygon points="9,24 15,24 12,30" fill="#f0c8a0" transform="rotate(15, 12, 13)"/>
      <rect x="9" y="2" width="6" height="3" rx="1" fill="#e87a8a" transform="rotate(15, 12, 13)"/>
      <circle cx="12" cy="28" r="0.8" fill="#2c1f14" transform="rotate(15, 12, 13)"/>
    </svg>
  ),
  marker: (
    <svg viewBox="0 0 32 32" className="w-7 h-7">
      <rect x="10" y="4" width="8" height="16" rx="2" fill="#5c1a2a"/>
      <rect x="10" y="20" width="8" height="4" rx="1" fill="#2c1f14"/>
      <path d="M12 24 L16 24 L14 28 Z" fill="#2c1f14"/>
      <rect x="10" y="4" width="8" height="3" rx="2" fill="#8b3a4a"/>
    </svg>
  ),
  highlighter: (
    <svg viewBox="0 0 32 32" className="w-7 h-7">
      <rect x="9" y="2" width="10" height="20" rx="3" fill="#f7e98e" opacity="0.9"/>
      <rect x="11" y="22" width="6" height="6" rx="1" fill="#e8d76e"/>
      <path d="M13 28 L15 31 L17 28" fill="#c9a83a"/>
      <rect x="9" y="2" width="10" height="4" rx="3" fill="#f5d76e" opacity="0.5"/>
    </svg>
  ),
  brush: (
    <svg viewBox="0 0 32 32" className="w-7 h-7">
      <rect x="13" y="4" width="4" height="16" rx="1" fill="#c9a060"/>
      <ellipse cx="15" cy="24" rx="5" ry="6" fill="#8b6b4a"/>
      <ellipse cx="15" cy="22" rx="3" ry="2" fill="#a08060"/>
      <rect x="12" y="4" width="6" height="2" rx="1" fill="#b0a090"/>
    </svg>
  ),
  eraser: (
    <svg viewBox="0 0 32 32" className="w-7 h-7">
      <rect x="6" y="10" width="20" height="12" rx="2" fill="#f0c0c0"/>
      <rect x="6" y="10" width="20" height="4" rx="2" fill="#e8b0b0"/>
      <rect x="6" y="18" width="20" height="4" rx="2" fill="#d4a0a0"/>
      <text x="16" y="18" textAnchor="middle" fontSize="6" fill="#8b6060" fontFamily="sans-serif">ERASER</text>
    </svg>
  ),
  select: (
    <svg viewBox="0 0 32 32" className="w-7 h-7">
      <path d="M10 4 L10 24 L15 20 L20 28 L23 26 L18 18 L24 16 Z" fill="#5c4a35" opacity="0.8"/>
    </svg>
  ),
  pan: (
    <svg viewBox="0 0 32 32" className="w-7 h-7">
      <path d="M16 4 L14 10 L12 10 L12 18 Q12 24 16 26 Q20 24 20 18 L20 10 L18 10 Z" fill="none" stroke="#5c4a35" strokeWidth="1.5" strokeLinecap="round"/>
      <circle cx="14" cy="14" r="1" fill="#5c4a35"/>
      <circle cx="18" cy="14" r="1" fill="#5c4a35"/>
    </svg>
  ),
  text: (
    <svg viewBox="0 0 32 32" className="w-7 h-7">
      <text x="6" y="24" fontSize="22" fontFamily="'Caveat', cursive" fill="#2c1f14" opacity="0.8">A</text>
    </svg>
  ),
  polaroid: (
    <svg viewBox="0 0 32 32" className="w-7 h-7">
      <rect x="6" y="4" width="20" height="24" rx="1.5" fill="#faf8f2" stroke="#c4b8a0" strokeWidth="1.2"/>
      <rect x="8" y="6" width="16" height="16" fill="#e0d8c8"/>
      <line x1="10" y1="24" x2="22" y2="24" stroke="#8b7a65" strokeWidth="1" strokeLinecap="round"/>
      <line x1="10" y1="26" x2="16" y2="26" stroke="#8b7a65" strokeWidth="0.8" strokeLinecap="round"/>
    </svg>
  ),
  image: (
    <svg viewBox="0 0 32 32" className="w-7 h-7">
      <rect x="4" y="6" width="24" height="20" rx="1" fill="#faf8f2" stroke="#c4b8a0" strokeWidth="1"/>
      <rect x="6" y="8" width="20" height="14" fill="#e0d8c8"/>
      <circle cx="12" cy="13" r="3" fill="#f5d76e" opacity="0.7"/>
      <path d="M6 22 L12 16 L18 20 L22 14 L26 22 Z" fill="#a0c4a0" opacity="0.5"/>
    </svg>
  ),
  decoration: (
    <svg viewBox="0 0 32 32" className="w-7 h-7">
      <path d="M16 4 L18 12 L26 12 L20 17 L22 25 L16 20 L10 25 L12 17 L6 12 L14 12 Z" fill="#f5d76e" stroke="#c9a83a" strokeWidth="0.5" opacity="0.85"/>
    </svg>
  ),
};

const TOOL_LABELS: Record<string, string> = {
  select: 'Select',
  pan: 'Move',
  pen: 'Pen',
  pencil: 'Pencil',
  marker: 'Marker',
  highlighter: 'Highlighter',
  brush: 'Brush',
  eraser: 'Eraser',
  text: 'Text',
  polaroid: 'Polaroid',
  image: 'Picture',
  decoration: 'Stickers',
};

export default function StationeryToolbar() {
  const activeTool = useDrawingStore((s) => s.activeTool);
  const setTool = useDrawingStore((s) => s.setTool);
  const color = useDrawingStore((s) => s.color);
  const setColor = useDrawingStore((s) => s.setColor);
  const size = useDrawingStore((s) => s.size);
  const setSize = useDrawingStore((s) => s.setSize);
  const opacity = useDrawingStore((s) => s.opacity);
  const setOpacity = useDrawingStore((s) => s.setOpacity);

  const addElement = useCanvasStore((s) => s.addElement);
  const selectedElementId = useCanvasStore((s) => s.selectedElementId);
  const updateElement = useCanvasStore((s) => s.updateElement);
  const removeElement = useCanvasStore((s) => s.removeElement);
  const setSelectedElement = useCanvasStore((s) => s.setSelectedElement);
  const selectedElement = useCanvasStore((s) => s.elements.get(selectedElementId || ''));
  const camera = useCanvasStore((s) => s.camera);
  const viewportSize = useCanvasStore((s) => s.viewportSize);
  const memberId = useAuthStore((s) => s.memberId);

  const [isExpanded, setIsExpanded] = useState(true);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showDecorations, setShowDecorations] = useState(false);
  const [showFontPicker, setShowFontPicker] = useState(false);
  const [selectedFont, setSelectedFont] = useState('Caveat');
  const [uploadMode, setUploadMode] = useState<'polaroid' | 'image'>('polaroid');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [copiedLink, setCopiedLink] = useState(false);

  const handleColorChange = useCallback((newColor: string) => {
    setColor(newColor);
    if (selectedElement && selectedElement.type === 'text') {
      updateElement(selectedElement.id, { color: newColor }, 'changed text color');
    }
  }, [selectedElement, updateElement, setColor]);

  const handleShareLink = useCallback(async () => {
    if (typeof window !== 'undefined') {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  }, []);

  const handleToolClick = (tool: string) => {
    if (tool === 'polaroid') {
      setUploadMode('polaroid');
      fileInputRef.current?.click();
      return;
    }
    if (tool === 'image') {
      setUploadMode('image');
      fileInputRef.current?.click();
      return;
    }
    if (tool === 'decoration') {
      setShowDecorations(!showDecorations);
      return;
    }
    if (tool === 'text') {
      setTool('text');
      // Place a text element in center of viewport
      const worldCenterX = (-camera.x + viewportSize.width / 2) / camera.scale;
      const worldCenterY = (-camera.y + viewportSize.height / 2) / camera.scale;
      const textElement: TextElement = {
        id: crypto.randomUUID(),
        type: 'text',
        x: worldCenterX - 100,
        y: worldCenterY - 20,
        rotation: (Math.random() - 0.5) * 4,
        scaleX: 1,
        scaleY: 1,
        zIndex: 0,
        text: 'Write something...',
        fontFamily: selectedFont,
        fontSize: 24,
        color: color,
        opacity: 0.9,
        width: 250,
        height: 40,
        createdBy: memberId || '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      addElement(textElement);
      setSelectedElement(textElement.id);
      return;
    }
    setTool(tool as ActiveTool);
    setShowDecorations(false);
  };

  // Handle image upload
  const handleImageUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (ev) => {
        const dataUrl = ev.target?.result as string;
        const img = new Image();
        img.onload = () => {
          // Scale down if too large
          let w = img.width;
          let h = img.height;
          const maxDim = 400;
          if (w > maxDim || h > maxDim) {
            const ratio = Math.min(maxDim / w, maxDim / h);
            w *= ratio;
            h *= ratio;
          }

          const worldCenterX = (-camera.x + viewportSize.width / 2) / camera.scale;
          const worldCenterY = (-camera.y + viewportSize.height / 2) / camera.scale;

          if (uploadMode === 'polaroid') {
            const polaroid: PolaroidElement = {
              id: crypto.randomUUID(),
              type: 'polaroid',
              x: worldCenterX - w / 2,
              y: worldCenterY - h / 2,
              rotation: (Math.random() - 0.5) * 15, // Natural slight angle
              scaleX: 1,
              scaleY: 1,
              zIndex: 0,
              imageUrl: dataUrl,
              caption: '',
              timestamp: new Date().toISOString(),
              isDeveloping: true,
              width: w,
              height: h,
              createdBy: memberId || '',
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
            addElement(polaroid);
          } else {
            const plainImage: ImageElement = {
              id: crypto.randomUUID(),
              type: 'image',
              x: worldCenterX - w / 2,
              y: worldCenterY - h / 2,
              rotation: (Math.random() - 0.5) * 6, // Natural slight tilt
              scaleX: 1,
              scaleY: 1,
              zIndex: 0,
              imageUrl: dataUrl,
              width: w,
              height: h,
              createdBy: memberId || '',
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
            addElement(plainImage);
          }
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);

      // Reset input
      e.target.value = '';
    },
    [camera, viewportSize, memberId, addElement, uploadMode]
  );

  const drawingTools: ActiveTool[] = ['pen', 'pencil', 'marker', 'highlighter', 'brush', 'eraser'];
  const actionTools: ActiveTool[] = ['select', 'pan'];
  const contentTools = ['text', 'polaroid', 'image', 'decoration'];

  return (
    <>
      {/* Hidden file input for image upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImageUpload}
      />

      {/* Decoration palette popup */}
      <DecorationPalette
        isOpen={showDecorations}
        onClose={() => setShowDecorations(false)}
      />

      {/* Vertical stack wrapper to dynamically stack formatting panel, drawers, and main toolbar to prevent any overlaps */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-3 max-w-[95vw] pointer-events-none w-max">
        
        {/* Font picker popup */}
        <AnimatePresence>
          {showFontPicker && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="pointer-events-auto z-50"
            >
              <FontPicker
                selectedFont={selectedElement && selectedElement.type === 'text' ? selectedElement.fontFamily : selectedFont}
                onSelectFont={(f) => {
                  if (selectedElement && selectedElement.type === 'text') {
                    updateElement(selectedElement.id, { fontFamily: f }, 'changed font family');
                  } else {
                    setSelectedFont(f);
                  }
                  setShowFontPicker(false);
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Ink drawer popup */}
        <AnimatePresence>
          {showColorPicker && (
            <motion.div
              initial={{ opacity: 0, y: 15, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 15, scale: 0.95 }}
              transition={{ type: 'spring', damping: 20, stiffness: 250 }}
              className="pointer-events-auto z-50 p-4 rounded-xl flex flex-col gap-3 select-none"
              style={{
                background: '#fcfaf5',
                backgroundImage: 'radial-gradient(circle at 10px 10px, rgba(120, 100, 80, 0.03) 0%, transparent 100%)',
                border: '2px solid #b8945f',
                boxShadow: '0 8px 30px rgba(92, 74, 53, 0.3)',
                width: '280px',
              }}
            >
              <div className="flex justify-between items-center border-b border-[#c4b8a0]/30 pb-1.5">
                <span className="text-md font-semibold text-[#2c1f14]" style={{ fontFamily: "'Caveat', cursive" }}>
                  Our Ink Well
                </span>
                <button 
                  onClick={() => setShowColorPicker(false)}
                  className="text-[10px] text-[#8b7a65] hover:text-[#2c1f14] uppercase tracking-wider font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[11px] text-[#8b7a65] font-semibold">Rich Writing Inks</span>
                <div className="grid grid-cols-6 gap-2">
                  {WRITING_INKS.map((c) => (
                    <InkWell
                      key={c}
                      colorCode={c}
                      isSelected={color === c}
                      onClick={() => handleColorChange(c)}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[11px] text-[#8b7a65] font-semibold">Pastel Highlighters</span>
                <div className="grid grid-cols-6 gap-2">
                  {PASTEL_INKS.map((c) => (
                    <InkWell
                      key={c}
                      colorCode={c}
                      isSelected={color === c}
                      onClick={() => handleColorChange(c)}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#c4b8a0]/30 pt-2.5">
                <span className="text-[11px] text-[#8b7a65] font-semibold">Mix Custom Ink</span>
                <div className="relative w-8 h-8 rounded-lg overflow-hidden border border-[#5c4a35]/30 hover:border-[#8b6b4a] transition-colors cursor-pointer flex items-center justify-center bg-[#faf8f2]">
                  <svg viewBox="0 0 32 32" className="w-6 h-6">
                    <rect x="12" y="3" width="8" height="4" rx="1" fill="#42301f"/>
                    <rect x="14" y="7" width="4" height="3" fill="#6e563d"/>
                    <path d="M8 10 H24 A2 2 0 0 1 26 12 V26 A2 2 0 0 1 24 28 H8 A2 2 0 0 1 6 26 V12 A2 2 0 0 1 8 10 Z" fill="#b0a090" opacity="0.4"/>
                    <path d="M8 18 H24 V26 A2 2 0 0 1 24 28 H8 A2 2 0 0 1 6 26 V18 Z" fill={color}/>
                    <rect x="10" y="14" width="12" height="6" rx="0.5" fill="#faf8f2" stroke="#8b7a65" strokeWidth="0.5"/>
                    <text x="16" y="18" textAnchor="middle" fontSize="4" fill="#5c4a35" fontFamily="sans-serif">INK</text>
                  </svg>
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => handleColorChange(e.target.value)}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        
        {/* Text formatting panel, visible when a text element is selected */}
        <AnimatePresence>
          {selectedElement && selectedElement.type === 'text' && (
            <motion.div
              initial={{ opacity: 0, y: 15, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 15, scale: 0.95 }}
              transition={{ type: 'spring', damping: 20, stiffness: 250 }}
              className="pointer-events-auto px-3 md:px-4 py-2 md:py-2.5 rounded-xl flex flex-wrap items-center justify-center gap-2 md:gap-4 select-none max-w-full"
            style={{
              background: '#fcfaf5',
              backgroundImage: 'radial-gradient(circle at 10px 10px, rgba(120, 100, 80, 0.03) 0%, transparent 100%)',
              border: '2px solid #b8945f',
              boxShadow: '0 8px 30px rgba(92, 74, 53, 0.3)',
            }}
          >
            {/* Font Selector Trigger */}
            <div className="relative">
              <button
                onClick={() => setShowFontPicker(!showFontPicker)}
                className="px-3 py-1.5 rounded-lg border border-[#8b6b4a]/30 hover:bg-[#ebdcc8]/30 text-sm font-semibold text-[#5c4a35] transition-all flex items-center gap-1 cursor-pointer"
                style={{ fontFamily: `'${selectedElement.fontFamily}', cursive` }}
              >
                <span>{selectedElement.fontFamily}</span>
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-none stroke-current" strokeWidth="2.5">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
            </div>

            {/* Divider */}
            <div className="h-6 w-px bg-[#c4b8a0]/30" />

            {/* Font Size control */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-[#8b7a65] font-bold uppercase tracking-wider">Size</span>
              <input
                type="range"
                min="12"
                max="120"
                value={selectedElement.fontSize}
                onChange={(e) => updateElement(selectedElement.id, { fontSize: Number(e.target.value) }, 'changed font size')}
                className="w-20 h-1 accent-[#2c1f14] cursor-pointer"
                style={{ accentColor: '#8b6b4a' }}
              />
              <span className="text-xs font-semibold text-[#5c4a35] w-8 text-right">{selectedElement.fontSize}px</span>
            </div>

            {/* Divider */}
            <div className="h-6 w-px bg-[#c4b8a0]/30" />

            {/* Bold / Italic Toggles */}
            <div className="flex gap-1">
              {/* Bold */}
              <button
                onClick={() => {
                  const isBold = selectedElement.fontStyle?.includes('bold') || false;
                  const isItalic = selectedElement.fontStyle?.includes('italic') || false;
                  let nextStyle: any = 'normal';
                  if (!isBold && isItalic) nextStyle = 'bold italic';
                  else if (!isBold && !isItalic) nextStyle = 'bold';
                  else if (isBold && isItalic) nextStyle = 'italic';
                  else if (isBold && !isItalic) nextStyle = 'normal';
                  updateElement(selectedElement.id, { fontStyle: nextStyle }, 'toggled bold');
                }}
                className={`p-1.5 rounded-lg border transition-all cursor-pointer font-bold w-7 h-7 flex items-center justify-center text-sm
                  ${selectedElement.fontStyle?.includes('bold')
                    ? 'bg-[#8b6b4a]/20 border-[#8b6b4a] text-[#2c1f14]'
                    : 'border-transparent hover:bg-[#ebdcc8]/30 text-[#8b7a65]'
                  }`}
                title="Bold"
              >
                B
              </button>

              {/* Italic */}
              <button
                onClick={() => {
                  const isBold = selectedElement.fontStyle?.includes('bold') || false;
                  const isItalic = selectedElement.fontStyle?.includes('italic') || false;
                  let nextStyle: any = 'normal';
                  if (!isItalic && isBold) nextStyle = 'bold italic';
                  else if (!isItalic && !isBold) nextStyle = 'italic';
                  else if (isItalic && isBold) nextStyle = 'bold';
                  else if (isItalic && !isBold) nextStyle = 'normal';
                  updateElement(selectedElement.id, { fontStyle: nextStyle }, 'toggled italic');
                }}
                className={`p-1.5 rounded-lg border transition-all cursor-pointer italic w-7 h-7 flex items-center justify-center text-sm
                  ${selectedElement.fontStyle?.includes('italic')
                    ? 'bg-[#8b6b4a]/20 border-[#8b6b4a] text-[#2c1f14]'
                    : 'border-transparent hover:bg-[#ebdcc8]/30 text-[#8b7a65]'
                  }`}
                title="Italic"
              >
                I
              </button>
            </div>

            {/* Divider */}
            <div className="h-6 w-px bg-[#c4b8a0]/30" />

            {/* Alignment Toggles */}
            <div className="flex gap-1">
              {/* Left */}
              <button
                onClick={() => updateElement(selectedElement.id, { align: 'left' }, 'changed alignment')}
                className={`p-1.5 rounded-lg border transition-all cursor-pointer w-7 h-7 flex items-center justify-center
                  ${(selectedElement.align || 'left') === 'left'
                    ? 'bg-[#8b6b4a]/20 border-[#8b6b4a] text-[#2c1f14]'
                    : 'border-transparent hover:bg-[#ebdcc8]/30 text-[#8b7a65]'
                  }`}
                title="Align Left"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2.2">
                  <line x1="21" y1="6" x2="3" y2="6" />
                  <line x1="15" y1="12" x2="3" y2="12" />
                  <line x1="17" y1="18" x2="3" y2="18" />
                </svg>
              </button>

              {/* Center */}
              <button
                onClick={() => updateElement(selectedElement.id, { align: 'center' }, 'changed alignment')}
                className={`p-1.5 rounded-lg border transition-all cursor-pointer w-7 h-7 flex items-center justify-center
                  ${selectedElement.align === 'center'
                    ? 'bg-[#8b6b4a]/20 border-[#8b6b4a] text-[#2c1f14]'
                    : 'border-transparent hover:bg-[#ebdcc8]/30 text-[#8b7a65]'
                  }`}
                title="Align Center"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2.2">
                  <line x1="18" y1="6" x2="6" y2="6" />
                  <line x1="21" y1="12" x2="3" y2="12" />
                  <line x1="18" y1="18" x2="6" y2="18" />
                </svg>
              </button>

              {/* Right */}
              <button
                onClick={() => updateElement(selectedElement.id, { align: 'right' }, 'changed alignment')}
                className={`p-1.5 rounded-lg border transition-all cursor-pointer w-7 h-7 flex items-center justify-center
                  ${selectedElement.align === 'right'
                    ? 'bg-[#8b6b4a]/20 border-[#8b6b4a] text-[#2c1f14]'
                    : 'border-transparent hover:bg-[#ebdcc8]/30 text-[#8b7a65]'
                  }`}
                title="Align Right"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2.2">
                  <line x1="21" y1="6" x2="3" y2="6" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                  <line x1="21" y1="18" x2="7" y2="18" />
                </svg>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

        {/* Main Toolbar */}
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', damping: 25, stiffness: 200, delay: 0.5 }}
          className="pointer-events-auto max-w-full w-max"
      >
        {/* Toggle button */}
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="absolute -top-3 left-1/2 -translate-x-1/2 
                     w-8 h-3 rounded-full bg-[#8b6b4a] opacity-60 hover:opacity-100
                     transition-opacity cursor-pointer"
          title={isExpanded ? 'Close toolbox' : 'Open toolbox'}
        />

        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ scaleY: 0, opacity: 0 }}
              animate={{ scaleY: 1, opacity: 1 }}
              exit={{ scaleY: 0, opacity: 0 }}
              transition={{ type: 'spring', damping: 20, stiffness: 300 }}
              style={{ transformOrigin: 'bottom' }}
              className="rounded-2xl overflow-hidden"
            >
              {/* Wood-grain textured toolbar body */}
              <div
                className="flex flex-col md:flex-row items-center gap-2 md:gap-1 px-3 md:px-4 py-2.5 md:py-3 rounded-2xl border border-[#a08060]/45 max-w-full"
                style={{
                  backgroundImage: `linear-gradient(rgba(253, 251, 247, 0.55), rgba(253, 251, 247, 0.55)), url(/toolbar_background.jpg)`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  backdropFilter: 'blur(6px)',
                  boxShadow: `
                    0 4px 20px rgba(92, 74, 53, 0.3),
                    inset 0 1px 0 rgba(255, 255, 255, 0.3),
                    inset 0 -2px 4px rgba(0, 0, 0, 0.05)
                  `,
                }}
              >
                {/* Row 1 / Group A: Select, Pen, Pencil, Marker, Highlighter, Brush, Eraser, Text, Polaroid, Image */}
                <div className="flex items-center gap-1 flex-wrap justify-center">
                  {/* Action tools */}
                  <div className="flex gap-1 pr-1.5 md:pr-2 border-r border-[#8b6b4a]/30">
                    {actionTools.map((tool) => (
                      <ToolButton
                        key={tool}
                        tool={tool}
                        isActive={activeTool === tool}
                        onClick={() => handleToolClick(tool)}
                      />
                    ))}
                  </div>

                  {/* Drawing tools */}
                  <div className="flex gap-1 px-1.5 md:px-2 border-r border-[#8b6b4a]/30">
                    {drawingTools.map((tool) => (
                      <ToolButton
                        key={tool}
                        tool={tool}
                        isActive={activeTool === tool}
                        onClick={() => handleToolClick(tool)}
                      />
                    ))}
                  </div>

                  {/* Content tools */}
                  <div className="flex gap-1 pl-1.5 md:pl-2">
                    {contentTools.map((tool) => (
                      <ToolButton
                        key={tool}
                        tool={tool}
                        isActive={activeTool === tool || (tool === 'decoration' && showDecorations)}
                        onClick={() => handleToolClick(tool)}
                      />
                    ))}
                  </div>
                </div>

                {/* Divider between tools and settings */}
                <div className="hidden md:block w-px h-8 bg-[#8b6b4a]/30 mx-1.5" />

                {/* Row 2 / Group B: Inks, Brush Size, Utilities */}
                <div className="flex items-center gap-2 flex-wrap justify-center mt-1 md:mt-0">
                  {/* Color palette (compact) */}
                  <div className="flex items-center gap-1.5 px-1 md:px-2 border-r border-[#8b6b4a]/30">
                    {WRITING_INKS.slice(0, 5).concat(PASTEL_INKS.slice(0, 1)).map((c) => (
                      <InkWell
                        key={c}
                        colorCode={c}
                        isSelected={color === c}
                        onClick={() => handleColorChange(c)}
                      />
                    ))}
                    
                    {/* Palette toggle */}
                    <button
                      onClick={() => setShowColorPicker(!showColorPicker)}
                      className={`p-1 rounded-lg transition-all hover:scale-115 cursor-pointer flex items-center justify-center
                        ${showColorPicker ? 'bg-[#f5efe0]/30 shadow-inner ring-1 ring-white/20' : 'opacity-85 hover:opacity-100'}`}
                      title="Open Ink Drawer"
                    >
                      <svg viewBox="0 0 32 32" className="w-5 h-5">
                        <path d="M16 4 C9 4 4 9 4 16 C4 23 9 28 16 28 C18.5 28 20 26.5 20 25 C20 24.2 19.6 23.5 19.2 23 C18.8 22.5 18.5 22 18.5 21.5 C18.5 20.5 19.5 19.5 20.5 19.5 H22 C25.5 19.5 28 17 28 13 C28 8 22.5 4 16 4 Z" fill="none" stroke="#faf8f2" strokeWidth="1.8"/>
                        <circle cx="9" cy="11" r="2.5" fill="#5c1a2a"/>
                        <circle cx="12" cy="7.5" r="2.5" fill="#1a3a5c"/>
                        <circle cx="17.5" cy="7.5" r="2.5" fill="#3d5c1a"/>
                        <circle cx="23" cy="11" r="2.5" fill="#c9783a"/>
                        <circle cx="14" cy="16.5" r="3" fill="#2c1f14"/>
                      </svg>
                    </button>
                  </div>

                  {/* Brush size */}
                  <div className="flex items-center gap-2 px-1 md:px-2 border-r border-[#8b6b4a]/30">
                    <input
                      type="range"
                      min="1"
                      max="30"
                      value={size}
                      onChange={(e) => setSize(Number(e.target.value))}
                      className="w-14 md:w-16 h-1 accent-[#2c1f14] cursor-pointer"
                      style={{ accentColor: '#f5efe0' }}
                    />
                    <div
                      className="rounded-full bg-[#2c1f14]"
                      style={{ width: `${Math.max(4, size)}px`, height: `${Math.max(4, size)}px` }}
                    />
                  </div>

                  {/* Utilities (Share & Delete) */}
                  <div className="flex items-center gap-1.5 pl-1 md:pl-2">
                    {/* Share Link Button */}
                    <button
                      onClick={handleShareLink}
                      className="p-1.5 rounded-lg transition-all hover:scale-115 cursor-pointer flex items-center justify-center opacity-85 hover:opacity-100 border border-[#8b6b4a]/30"
                      title="Copy Share Link to Clipboard"
                    >
                      {copiedLink ? (
                        <span className="text-[11px] text-[#faf6ee] font-bold bg-[#c9783a] px-2 py-0.5 rounded shadow-sm animate-pulse" style={{ fontFamily: "'Caveat', cursive" }}>
                          Copied!
                        </span>
                      ) : (
                        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-[#faf8f2]" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                        </svg>
                      )}
                    </button>

                    {/* Delete Selected Element Button */}
                    {selectedElementId && (
                      <motion.button
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        onClick={() => {
                          removeElement(selectedElementId);
                          setSelectedElement(null);
                        }}
                        className="p-1.5 rounded-lg transition-all hover:scale-115 cursor-pointer flex items-center justify-center opacity-85 hover:opacity-100 border border-[#8b6b4a]/30 bg-[#e87a8a]/20 hover:bg-[#e87a8a]/40"
                        title="Delete Selected Element"
                      >
                        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-[#5c1a2a]" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          <line x1="10" y1="11" x2="10" y2="17" />
                          <line x1="14" y1="11" x2="14" y2="17" />
                        </svg>
                      </motion.button>
                    )}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </>
  );
}

// --- Tool Button Component ---
function ToolButton({
  tool,
  isActive,
  onClick,
}: {
  tool: string;
  isActive: boolean;
  onClick: () => void;
}) {
  return (
    <motion.button
      onClick={onClick}
      whileHover={{ y: -2, scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      className={`relative p-2 rounded-xl transition-all border
        ${isActive
          ? 'bg-[#fcfaf5]/85 border-[#8b6b4a]/40 shadow-sm'
          : 'border-transparent hover:bg-[#fcfaf5]/45 hover:border-[#8b6b4a]/20'
        }`}
      title={TOOL_LABELS[tool]}
    >
      {ToolIcons[tool]}
      {isActive && (
        <motion.div
          layoutId="tool-indicator"
          className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 
                     w-4 h-1 rounded-full bg-[#8b6b4a]/80"
          transition={{ type: 'spring', damping: 20, stiffness: 300 }}
        />
      )}
    </motion.button>
  );
}

// --- Helpers & Constants for Colors ---

const WRITING_INKS = [
  '#2c1f14', // Deep ink brown
  '#1a1a1a', // Charcoal black
  '#1a3a5c', // Dark navy
  '#5c1a2a', // Burgundy
  '#3d5c1a', // Forest green
  '#5c4a1a', // Olive gold
  '#4a1a5c', // Deep plum
  '#c9783a', // Warm copper
  '#c97a8a', // Dusty rose
];

const PASTEL_INKS = [
  '#f7e98e', // Soft yellow
  '#f5b7c5', // Soft pink
  '#b5e6a3', // Soft green
  '#a8d8ea', // Soft blue
  '#e6c9a8', // Soft peach
  '#dcd6f7', // Soft lavender
];

function adjustColorBrightness(hex: string, percent: number) {
  let R = parseInt(hex.substring(1, 3), 16);
  let G = parseInt(hex.substring(3, 5), 16);
  let B = parseInt(hex.substring(5, 7), 16);

  R = Math.max(0, Math.min(255, R + (R * percent) / 100));
  G = Math.max(0, Math.min(255, G + (G * percent) / 100));
  B = Math.max(0, Math.min(255, B + (B * percent) / 100));

  const rHex = Math.round(R).toString(16).padStart(2, '0');
  const gHex = Math.round(G).toString(16).padStart(2, '0');
  const bHex = Math.round(B).toString(16).padStart(2, '0');

  return `#${rHex}${gHex}${bHex}`;
}

function InkWell({
  colorCode,
  isSelected,
  onClick,
}: {
  colorCode: string;
  isSelected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`relative w-6 h-6 rounded-full transition-all hover:scale-120 cursor-pointer flex items-center justify-center
        ${isSelected ? 'ring-2 ring-[#d4af37] scale-110' : 'opacity-90 hover:opacity-100'}`}
      style={{
        background: `radial-gradient(circle at 35% 35%, ${colorCode} 0%, ${adjustColorBrightness(colorCode, -25)} 85%)`,
        boxShadow: isSelected 
          ? '0 3px 8px rgba(0,0,0,0.4), inset 0 1px 2px rgba(255,255,255,0.2)' 
          : '0 1px 3px rgba(0,0,0,0.3), inset 0 1px 2px rgba(255,255,255,0.1)',
        border: '1.5px solid #dcd1be',
      }}
      title={colorCode}
    >
      <div className="absolute top-1 left-1.5 w-1 h-1 bg-white rounded-full opacity-60" />
      {isSelected && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-1.5 h-1.5 rounded-full bg-white/70" />
        </div>
      )}
    </button>
  );
}

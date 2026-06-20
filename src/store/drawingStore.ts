// ============================================================================
// Drawing Store — Our Infinite Notebook
// ============================================================================
// Zustand store for drawing tools, brush settings, and active strokes.
// ============================================================================

import { create } from 'zustand';
import type { DrawingTool, ActiveTool, StrokeElement, StrokePoint, BoundingBox } from '@/types';

interface DrawingState {
  // Tool state
  activeTool: ActiveTool;
  color: string;
  size: number;
  opacity: number;

  // Drawing state
  isDrawing: boolean;
  currentStrokePoints: StrokePoint[];

  // Actions
  setTool: (tool: ActiveTool) => void;
  setColor: (color: string) => void;
  setSize: (size: number) => void;
  setOpacity: (opacity: number) => void;

  // Stroke actions
  startStroke: (point: StrokePoint) => void;
  addPoint: (point: StrokePoint) => void;
  endStroke: (notebookId: string, createdBy: string) => StrokeElement | null;
  cancelStroke: () => void;
}

/** Calculate bounding box from stroke points */
function calculateBoundingBox(points: StrokePoint[]): BoundingBox {
  if (points.length === 0) return { x: 0, y: 0, width: 0, height: 0 };

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** Generate a unique ID */
function generateId(): string {
  return crypto.randomUUID ? crypto.randomUUID() :
    `stroke-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

export const useDrawingStore = create<DrawingState>()((set, get) => ({
  // Defaults: pen tool with dark ink
  activeTool: 'pen',
  color: '#2c1f14',
  size: 3,
  opacity: 1,
  isDrawing: false,
  currentStrokePoints: [],

  setTool: (tool) => set({ activeTool: tool }),
  setColor: (color) => set({ color }),
  setSize: (size) => set({ size: Math.max(1, Math.min(size, 50)) }),
  setOpacity: (opacity) => set({ opacity: Math.max(0.1, Math.min(opacity, 1)) }),

  startStroke: (point) => {
    set({ isDrawing: true, currentStrokePoints: [point] });
  },

  addPoint: (point) => {
    set((state) => ({
      currentStrokePoints: [...state.currentStrokePoints, point],
    }));
  },

  endStroke: (notebookId, createdBy) => {
    const state = get();
    if (state.currentStrokePoints.length < 2) {
      set({ isDrawing: false, currentStrokePoints: [] });
      return null;
    }

    const tool = state.activeTool as DrawingTool;
    const stroke: StrokeElement = {
      id: generateId(),
      notebookId,
      points: [...state.currentStrokePoints],
      tool,
      color: state.color,
      size: state.size,
      opacity: state.opacity,
      boundingBox: calculateBoundingBox(state.currentStrokePoints),
      createdBy,
      createdAt: new Date().toISOString(),
    };

    set({ isDrawing: false, currentStrokePoints: [] });
    return stroke;
  },

  cancelStroke: () => {
    set({ isDrawing: false, currentStrokePoints: [] });
  },
}));

// Warm ink color palette — not neon, not corporate
export const WARM_INK_PALETTE = [
  '#2c1f14', // Deep ink brown
  '#1a3a5c', // Dark navy
  '#5c1a2a', // Burgundy
  '#3d5c1a', // Forest green
  '#5c4a1a', // Olive gold
  '#4a1a5c', // Deep plum
  '#c9783a', // Warm copper
  '#c97a8a', // Dusty rose
];

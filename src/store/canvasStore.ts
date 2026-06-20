// ============================================================================
// Canvas Store — Our Infinite Notebook
// ============================================================================
// Central state for the infinite canvas: camera, elements, selection, undo/redo,
// checkpoints, and local persistence.
// ============================================================================

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { CanvasElement, CameraState, Point, ViewportRect, UndoAction, StrokeElement, Checkpoint } from '@/types';
import { globalSpatialIndex } from '@/lib/spatialIndex';

interface CanvasState {
  // Camera
  camera: CameraState;
  viewportSize: { width: number; height: number };

  // Elements
  elements: Map<string, CanvasElement>;
  selectedElementId: string | null;

  // Strokes
  strokes: StrokeElement[];

  // Checkpoints
  checkpoints: Checkpoint[];

  // Undo/Redo
  undoStack: UndoAction[];
  redoStack: UndoAction[];

  // Z-index counter
  nextZIndex: number;

  // Actions — Camera
  setCamera: (camera: Partial<CameraState>) => void;
  panBy: (dx: number, dy: number) => void;
  zoomTo: (scale: number, focalPoint?: Point) => void;
  setViewportSize: (width: number, height: number) => void;
  animateCameraTo: (target: CameraState) => void;

  // Actions — Elements
  addElement: (element: CanvasElement) => void;
  updateElement: (id: string, updates: Partial<CanvasElement>) => void;
  removeElement: (id: string) => void;
  setSelectedElement: (id: string | null) => void;
  bringToFront: (id: string) => void;
  sendToBack: (id: string) => void;

  // Actions — Strokes
  addStroke: (stroke: StrokeElement) => void;
  removeStroke: (id: string) => void;

  // Actions — Checkpoints
  addCheckpoint: (name: string) => void;
  removeCheckpoint: (id: string) => void;

  // Actions — Undo/Redo
  undo: () => void;
  redo: () => void;
  pushUndo: (action: UndoAction) => void;

  // Computed
  getVisibleElements: () => CanvasElement[];
  getViewport: () => ViewportRect;
  screenToWorld: (point: Point) => Point;
  worldToScreen: (point: Point) => Point;
}

let cameraAnimationId: number | null = null;

export const useCanvasStore = create<CanvasState>()(
  persist(
    (set, get) => ({
      // Initial state
      camera: { x: 0, y: 0, scale: 1 },
      viewportSize: { width: 1920, height: 1080 },
      elements: (() => {
        const initialMap = new Map();
        const letterId = 'default-birthday-letter';
        const letterElement: CanvasElement = {
          id: letterId,
          type: 'text',
          x: 100,
          y: 150,
          rotation: -1.5,
          scaleX: 1,
          scaleY: 1,
          zIndex: 1,
          text: `Dearest Alaa,

Happy Birthday to the most beautiful person in my life. 

Thank you for being the warmth in my days, the smile on my face, and the love in my heart. In this infinite landscape of memories, you are my favorite page.

I am so grateful for every story we have written, and I can't wait for all the blank pages we have yet to fill, side by side.

With all my love,
Zaki`,
          fontFamily: 'Caveat',
          fontSize: 28,
          color: '#5c1a2a', // Burgundy ink
          opacity: 0.95,
          width: 580,
          height: 380,
          createdBy: 'system',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        initialMap.set(letterId, letterElement);
        return initialMap;
      })(),
      selectedElementId: null,
      strokes: [],
      checkpoints: [],
      undoStack: [],
      redoStack: [],
      nextZIndex: 1,

      // ------- Camera -------

      setCamera: (updates) =>
        set((state) => ({ camera: { ...state.camera, ...updates } })),

      panBy: (dx, dy) =>
        set((state) => ({
          camera: { ...state.camera, x: state.camera.x + dx, y: state.camera.y + dy },
        })),

      zoomTo: (scale, focalPoint) => {
        const state = get();
        const clampedScale = Math.max(0.1, Math.min(scale, 5));

        if (focalPoint) {
          const oldScale = state.camera.scale;
          const mouseWorldX = (focalPoint.x - state.camera.x) / oldScale;
          const mouseWorldY = (focalPoint.y - state.camera.y) / oldScale;
          set({
            camera: {
              x: focalPoint.x - mouseWorldX * clampedScale,
              y: focalPoint.y - mouseWorldY * clampedScale,
              scale: clampedScale,
            },
          });
        } else {
          set((s) => ({ camera: { ...s.camera, scale: clampedScale } }));
        }
      },

      setViewportSize: (width, height) => set({ viewportSize: { width, height } }),

      animateCameraTo: (target) => {
        if (cameraAnimationId !== null) {
          cancelAnimationFrame(cameraAnimationId);
          cameraAnimationId = null;
        }

        const start = { ...get().camera };
        const duration = 850; // smooth 850ms transition
        const startTime = performance.now();

        const step = (now: number) => {
          const elapsed = now - startTime;
          const progress = Math.min(elapsed / duration, 1);

          // Easing function: easeInOutCubic
          const ease = progress < 0.5
            ? 4 * progress * progress * progress
            : 1 - Math.pow(-2 * progress + 2, 3) / 2;

          const currentX = start.x + (target.x - start.x) * ease;
          const currentY = start.y + (target.y - start.y) * ease;
          const currentScale = start.scale + (target.scale - start.scale) * ease;

          set({
            camera: { x: currentX, y: currentY, scale: currentScale }
          });

          if (progress < 1) {
            cameraAnimationId = requestAnimationFrame(step);
          } else {
            cameraAnimationId = null;
          }
        };

        cameraAnimationId = requestAnimationFrame(step);
      },

      // ------- Elements -------

      addElement: (element) => {
        set((state) => {
          const newElements = new Map(state.elements);
          const el = { ...element, zIndex: state.nextZIndex };
          newElements.set(element.id, el);

          // Add to spatial index
          globalSpatialIndex.insert(element.id, {
            x: element.x,
            y: element.y,
            width: ('width' in element ? element.width : 100) * element.scaleX,
            height: ('height' in element ? element.height : 100) * element.scaleY,
          });

          return { elements: newElements, nextZIndex: state.nextZIndex + 1, redoStack: [] };
        });
      },

      updateElement: (id, updates) => {
        set((state) => {
          const el = state.elements.get(id);
          if (!el) return state;

          const newElements = new Map(state.elements);
          const updated = { ...el, ...updates, updatedAt: new Date().toISOString() } as CanvasElement;
          newElements.set(id, updated);

          // Update spatial index
          globalSpatialIndex.update(id, {
            x: updated.x,
            y: updated.y,
            width: ('width' in updated ? updated.width : 100) * updated.scaleX,
            height: ('height' in updated ? updated.height : 100) * updated.scaleY,
          });

          return { elements: newElements };
        });
      },

      removeElement: (id) => {
        set((state) => {
          const newElements = new Map(state.elements);
          newElements.delete(id);
          globalSpatialIndex.remove(id);
          return {
            elements: newElements,
            selectedElementId: state.selectedElementId === id ? null : state.selectedElementId,
          };
        });
      },

      setSelectedElement: (id) => set({ selectedElementId: id }),

      bringToFront: (id) => {
        set((state) => {
          const el = state.elements.get(id);
          if (!el) return state;
          const newElements = new Map(state.elements);
          newElements.set(id, { ...el, zIndex: state.nextZIndex } as CanvasElement);
          return { elements: newElements, nextZIndex: state.nextZIndex + 1 };
        });
      },

      sendToBack: (id) => {
        set((state) => {
          const el = state.elements.get(id);
          if (!el) return state;
          const newElements = new Map(state.elements);
          newElements.set(id, { ...el, zIndex: 0 } as CanvasElement);
          return { elements: newElements };
        });
      },

      // ------- Strokes -------

      addStroke: (stroke) => set((state) => ({ strokes: [...state.strokes, stroke] })),

      removeStroke: (id) =>
        set((state) => ({ strokes: state.strokes.filter((s) => s.id !== id) })),

      // ------- Checkpoints -------

      addCheckpoint: (name) => {
        const { camera } = get();
        const newCheckpoint: Checkpoint = {
          id: crypto.randomUUID(),
          name,
          camera: { ...camera },
          timestamp: new Date().toISOString(),
        };
        set((s) => ({ checkpoints: [...s.checkpoints, newCheckpoint] }));
      },

      removeCheckpoint: (id) => {
        set((s) => ({ checkpoints: s.checkpoints.filter((cp) => cp.id !== id) }));
      },

      // ------- Undo/Redo -------

      pushUndo: (action) =>
        set((state) => ({
          undoStack: [...state.undoStack.slice(-50), action],
          redoStack: [],
        })),

      undo: () => {
        const state = get();
        const action = state.undoStack[state.undoStack.length - 1];
        if (!action) return;

        const newUndoStack = state.undoStack.slice(0, -1);

        if (action.type === 'add' && action.after) {
          const newElements = new Map(state.elements);
          newElements.delete(action.elementId);
          set({ elements: newElements, undoStack: newUndoStack, redoStack: [...state.redoStack, action] });
        } else if (action.type === 'remove' && action.before) {
          const newElements = new Map(state.elements);
          newElements.set(action.elementId, action.before as CanvasElement);
          set({ elements: newElements, undoStack: newUndoStack, redoStack: [...state.redoStack, action] });
        } else if (action.type === 'update' && action.before) {
          const newElements = new Map(state.elements);
          newElements.set(action.elementId, action.before as CanvasElement);
          set({ elements: newElements, undoStack: newUndoStack, redoStack: [...state.redoStack, action] });
        }
      },

      redo: () => {
        const state = get();
        const action = state.redoStack[state.redoStack.length - 1];
        if (!action) return;

        const newRedoStack = state.redoStack.slice(0, -1);

        if (action.type === 'add' && action.after) {
          const newElements = new Map(state.elements);
          newElements.set(action.elementId, action.after as CanvasElement);
          set({ elements: newElements, redoStack: newRedoStack, undoStack: [...state.undoStack, action] });
        } else if (action.type === 'remove') {
          const newElements = new Map(state.elements);
          newElements.delete(action.elementId);
          set({ elements: newElements, redoStack: newRedoStack, undoStack: [...state.undoStack, action] });
        } else if (action.type === 'update' && action.after) {
          const newElements = new Map(state.elements);
          newElements.set(action.elementId, action.after as CanvasElement);
          set({ elements: newElements, redoStack: newRedoStack, undoStack: [...state.undoStack, action] });
        }
      },

      // ------- Computed -------

      getViewport: () => {
        const { camera, viewportSize } = get();
        return {
          x: -camera.x / camera.scale,
          y: -camera.y / camera.scale,
          width: viewportSize.width / camera.scale,
          height: viewportSize.height / camera.scale,
        };
      },

      getVisibleElements: () => {
        const state = get();
        const viewport = state.getViewport();

        const padded = {
          x: viewport.x - 200,
          y: viewport.y - 200,
          width: viewport.width + 400,
          height: viewport.height + 400,
        };

        const visibleIds = globalSpatialIndex.query(padded);
        const visible: CanvasElement[] = [];
        for (const id of visibleIds) {
          const el = state.elements.get(id);
          if (el) visible.push(el);
        }

        return visible.sort((a, b) => a.zIndex - b.zIndex);
      },

      screenToWorld: (point) => {
        const { camera } = get();
        return {
          x: (point.x - camera.x) / camera.scale,
          y: (point.y - camera.y) / camera.scale,
        };
      },

      worldToScreen: (point) => {
        const { camera } = get();
        return {
          x: point.x * camera.scale + camera.x,
          y: point.y * camera.scale + camera.y,
        };
      },
    }),
    {
      name: 'were-one-canvas-v2',
      storage: createJSONStorage(() => localStorage, {
        reviver: (key, value) => {
          if (key === 'elements' && value && typeof value === 'object') {
            return new Map(Object.entries(value));
          }
          return value;
        },
        replacer: (key, value) => {
          if (value instanceof Map) {
            return Object.fromEntries(value.entries());
          }
          return value;
        },
      }),
      // Rebuild the spatial index after localStorage hydration completes
      onRehydrateStorage: () => (state) => {
        if (state && state.elements) {
          globalSpatialIndex.clear();
          state.elements.forEach((element) => {
            globalSpatialIndex.insert(element.id, {
              x: element.x,
              y: element.y,
              width: ('width' in element ? element.width : 100) * element.scaleX,
              height: ('height' in element ? element.height : 100) * element.scaleY,
            });
          });
          console.log('[Store] Hydrated spatial index with', state.elements.size, 'elements');
        }
      },
      partialize: (state) => ({
        elements: state.elements,
        strokes: state.strokes,
        checkpoints: state.checkpoints,
        camera: state.camera,
        nextZIndex: state.nextZIndex,
      }),
    }
  )
);

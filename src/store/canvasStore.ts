// ============================================================================
// Canvas Store — Our Infinite Notebook
// ============================================================================
// Central state for the infinite canvas: camera, elements, selection, undo/redo,
// checkpoints, and local persistence.
// ============================================================================

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { CanvasElement, CameraState, Point, ViewportRect, UndoAction, StrokeElement, Checkpoint, HistoryItem } from '@/types';
import { globalSpatialIndex } from '@/lib/spatialIndex';
import { useAuthStore } from './authStore';
import { broadcastCheckpoint } from '@/lib/realtimeSync';

interface CanvasState {
  // Camera
  camera: CameraState;
  viewportSize: { width: number; height: number };

  // Elements
  elements: Map<string, CanvasElement>;
  selectedElementId: string | null;
  selectedElementIds: string[];

  // Strokes
  strokes: StrokeElement[];

  // Checkpoints
  checkpoints: Checkpoint[];

  // Undo/Redo
  undoStack: UndoAction[];
  redoStack: UndoAction[];

  // History Log
  historyLog: HistoryItem[];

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
  updateElement: (id: string, updates: Partial<CanvasElement>, description?: string) => void;
  updateElements: (updatesMap: Record<string, Partial<CanvasElement>>, description?: string) => void;
  removeElement: (id: string, description?: string) => void;
  setSelectedElement: (id: string | null) => void;
  setSelectedElements: (ids: string[]) => void;
  toggleSelectedElement: (id: string) => void;
  bringToFront: (id: string) => void;
  sendToBack: (id: string) => void;

  // Actions — Strokes
  addStroke: (stroke: StrokeElement) => void;
  removeStroke: (id: string) => void;

  // Actions — Local Realtime Callbacks
  receiveAddElement: (element: CanvasElement) => void;
  receiveUpdateElement: (id: string, updates: Partial<CanvasElement>) => void;
  receiveRemoveElement: (id: string) => void;
  receiveAddStroke: (stroke: StrokeElement) => void;
  receiveRemoveStroke: (id: string) => void;

  // Database Load
  loadNotebookData: (notebookId: string) => Promise<void>;

  // Actions — Checkpoints
  addCheckpoint: (name: string) => void;
  removeCheckpoint: (id: string) => void;
  receiveCheckpoint: (checkpoint: Checkpoint) => void;
  receiveRemoveCheckpoint: (id: string) => void;

  // Actions — History
  rollbackTo: (historyItemId: string) => Promise<void>;
  pushHistory: (actionType: HistoryItem['actionType'], description: string) => void;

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

function createDefaultBirthdayLetter(): CanvasElement {
  return {
    id: 'default-birthday-letter',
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
}

async function syncCheckpointsToDb(checkpoints: Checkpoint[]) {
  const { supabase, isSupabaseConfigured } = await import('@/lib/supabase');
  const notebookId = useAuthStore.getState().notebookId;
  if (isSupabaseConfigured() && supabase && notebookId) {
    const checkpointsElement = {
      id: 'notebook-checkpoints-data',
      notebook_id: notebookId,
      type: 'text',
      position_x: 0,
      position_y: 0,
      rotation: 0,
      scale_x: 1,
      scale_y: 1,
      z_index: -9999,
      data: {
        id: 'notebook-checkpoints-data',
        type: 'text',
        x: 0,
        y: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        zIndex: -9999,
        text: JSON.stringify(checkpoints),
        fontFamily: 'Arial',
        fontSize: 12,
        color: '#000000',
        opacity: 0,
        width: 0,
        height: 0,
        createdBy: 'system',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    };
    try {
      await supabase.from('canvas_elements').upsert(checkpointsElement);
    } catch (e) {
      console.error('Failed to sync checkpoints to DB:', e);
    }
  }
}

async function syncStateToDbAndBroadcast(elementsMap: Map<string, CanvasElement>, strokes: StrokeElement[]) {
  const { supabase, isSupabaseConfigured } = await import('@/lib/supabase');
  const notebookId = useAuthStore.getState().notebookId;

  if (isSupabaseConfigured() && supabase && notebookId) {
    try {
      // Delete all current DB elements (except checkpoints metadata) and strokes for this notebook
      await supabase.from('canvas_elements').delete().eq('notebook_id', notebookId).neq('id', 'notebook-checkpoints-data');
      await supabase.from('strokes').delete().eq('notebook_id', notebookId);

      // Batch insert elements
      const dbElements = Array.from(elementsMap.values()).map((el) => ({
        id: el.id,
        notebook_id: notebookId,
        type: el.type,
        position_x: el.x,
        position_y: el.y,
        rotation: el.rotation,
        scale_x: el.scaleX,
        scale_y: el.scaleY,
        z_index: el.zIndex,
        created_by: el.createdBy || null,
        data: { ...el },
      }));

      if (dbElements.length > 0) {
        await supabase.from('canvas_elements').insert(dbElements);
      }

      // Batch insert strokes
      const dbStrokes = strokes.map((s) => ({
        id: s.id,
        notebook_id: notebookId,
        points: s.points,
        tool: s.tool,
        color: s.color,
        size: s.size,
        opacity: s.opacity,
        bounding_box: s.boundingBox,
        created_by: s.createdBy || null,
      }));

      if (dbStrokes.length > 0) {
        await supabase.from('strokes').insert(dbStrokes);
      }

      // Broadcast rollback
      const { broadcastRollback } = await import('@/lib/realtimeSync');
      broadcastRollback();
    } catch (err) {
      console.error('[Store] Database error during syncStateToDbAndBroadcast:', err);
    }
  }
}

export const useCanvasStore = create<CanvasState>()(
  persist(
    (set, get) => ({
      // Initial state
      camera: { x: 0, y: 0, scale: 1 },
      viewportSize: { width: 1920, height: 1080 },
      elements: (() => {
        const initialMap = new Map();
        const letter = createDefaultBirthdayLetter();
        initialMap.set(letter.id, letter);
        return initialMap;
      })(),
      selectedElementId: null,
      selectedElementIds: [],
      strokes: [],
      checkpoints: [],
      undoStack: [],
      redoStack: [],
      historyLog: [],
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

          // Sync to Supabase in background
          import('@/lib/supabase').then(({ supabase, isSupabaseConfigured }) => {
            const authNotebookId = useAuthStore.getState().notebookId;
            if (isSupabaseConfigured() && supabase && authNotebookId) {
              const dbElement = {
                id: element.id,
                notebook_id: authNotebookId,
                type: element.type,
                position_x: element.x,
                position_y: element.y,
                rotation: element.rotation,
                scale_x: element.scaleX,
                scale_y: element.scaleY,
                z_index: el.zIndex,
                created_by: null, // No FK auth — use null to avoid FK violations
                data: { ...el },
              };
              supabase.from('canvas_elements').insert(dbElement).then(({ error }) => {
                if (error) console.error('[Store] Error inserting element to DB:', error);
              });
            }
          });

          // Broadcast addition in realtime
          import('@/lib/realtimeSync').then(({ broadcastElementChange }) => {
            broadcastElementChange('INSERT', el);
          });

          // Create history item
          const userName = useAuthStore.getState().displayName || 'Someone';
          const typeLabel = el.type === 'text' ? 'text' : el.type === 'image' ? 'photo' : el.type === 'polaroid' ? 'Polaroid' : 'sticker';
          const description = `${userName} added a ${typeLabel}`;

          const elementsState: Record<string, CanvasElement> = {};
          newElements.forEach((item, id) => {
            elementsState[id] = JSON.parse(JSON.stringify(item));
          });
          const strokesState = JSON.parse(JSON.stringify(state.strokes));

          const historyItem: HistoryItem = {
            id: crypto.randomUUID(),
            actionType: 'add_element',
            description,
            timestamp: new Date().toISOString(),
            userName,
            elementsState,
            strokesState,
          };

          return { 
            elements: newElements, 
            nextZIndex: state.nextZIndex + 1, 
            redoStack: [],
            historyLog: [historyItem, ...state.historyLog.slice(0, 49)]
          };
        });
      },

      updateElement: (id, updates, description) => {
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

          // Sync to Supabase in background via upsert to handle local-first items robustly
          import('@/lib/supabase').then(({ supabase, isSupabaseConfigured }) => {
            const authNotebookId = useAuthStore.getState().notebookId;
            if (isSupabaseConfigured() && supabase && authNotebookId) {
              const dbRecord = {
                id: id,
                notebook_id: authNotebookId,
                type: updated.type,
                position_x: updated.x,
                position_y: updated.y,
                rotation: updated.rotation,
                scale_x: updated.scaleX,
                scale_y: updated.scaleY,
                z_index: updated.zIndex,
                data: { ...updated },
              };
              supabase.from('canvas_elements').upsert(dbRecord).then(({ error }) => {
                if (error) console.error('[Store] Error upserting element to DB:', error);
              });
            }
          });

          // Broadcast update in realtime
          import('@/lib/realtimeSync').then(({ broadcastElementChange }) => {
            broadcastElementChange('UPDATE', updated);
          });

          // Create history item
          const userName = useAuthStore.getState().displayName || 'Someone';
          const typeLabel = updated.type === 'text' ? 'text' : updated.type === 'image' ? 'photo' : updated.type === 'polaroid' ? 'Polaroid' : 'sticker';
          const finalDesc = description || `${userName} modified a ${typeLabel}`;

          const elementsState: Record<string, CanvasElement> = {};
          newElements.forEach((item, id) => {
            elementsState[id] = JSON.parse(JSON.stringify(item));
          });
          const strokesState = JSON.parse(JSON.stringify(state.strokes));

          const historyItem: HistoryItem = {
            id: crypto.randomUUID(),
            actionType: 'update_element',
            description: finalDesc,
            timestamp: new Date().toISOString(),
            userName,
            elementsState,
            strokesState,
          };

          return { 
            elements: newElements,
            historyLog: [historyItem, ...state.historyLog.slice(0, 49)]
          };
        });
      },

      updateElements: (updatesMap, description) => {
        set((state) => {
          const newElements = new Map(state.elements);
          let updatedCount = 0;
          let firstUpdatedType = '';

          Object.entries(updatesMap).forEach(([id, updates]) => {
            const el = state.elements.get(id);
            if (el) {
              const updated = { ...el, ...updates, updatedAt: new Date().toISOString() } as CanvasElement;
              newElements.set(id, updated);
              updatedCount++;
              if (!firstUpdatedType) {
                firstUpdatedType = el.type === 'text' ? 'text' : el.type === 'image' ? 'photo' : el.type === 'polaroid' ? 'Polaroid' : 'sticker';
              }

              // Update spatial index
              globalSpatialIndex.update(id, {
                x: updated.x,
                y: updated.y,
                width: ('width' in updated ? updated.width : 100) * updated.scaleX,
                height: ('height' in updated ? updated.height : 100) * updated.scaleY,
              });

              // Sync to Supabase in background via upsert
              import('@/lib/supabase').then(({ supabase, isSupabaseConfigured }) => {
                const authNotebookId = useAuthStore.getState().notebookId;
                if (isSupabaseConfigured() && supabase && authNotebookId) {
                  const dbRecord = {
                    id: id,
                    notebook_id: authNotebookId,
                    type: updated.type,
                    position_x: updated.x,
                    position_y: updated.y,
                    rotation: updated.rotation,
                    scale_x: updated.scaleX,
                    scale_y: updated.scaleY,
                    z_index: updated.zIndex,
                    data: { ...updated },
                  };
                  supabase.from('canvas_elements').upsert(dbRecord).then(({ error }) => {
                    if (error) console.error('[Store] Error upserting elements to DB:', error);
                  });
                }
              });

              // Broadcast update in realtime
              import('@/lib/realtimeSync').then(({ broadcastElementChange }) => {
                broadcastElementChange('UPDATE', updated);
              });
            }
          });

          if (updatedCount === 0) return state;

          // Create history item
          const userName = useAuthStore.getState().displayName || 'Someone';
          const finalDesc = description || (updatedCount === 1 
            ? `${userName} modified a ${firstUpdatedType}`
            : `${userName} modified ${updatedCount} items`);

          const elementsState: Record<string, CanvasElement> = {};
          newElements.forEach((item, id) => {
            elementsState[id] = JSON.parse(JSON.stringify(item));
          });
          const strokesState = JSON.parse(JSON.stringify(state.strokes));

          const historyItem: HistoryItem = {
            id: crypto.randomUUID(),
            actionType: 'update_element',
            description: finalDesc,
            timestamp: new Date().toISOString(),
            userName,
            elementsState,
            strokesState,
          };

          return {
            elements: newElements,
            historyLog: [historyItem, ...state.historyLog.slice(0, 49)]
          };
        });
      },

      removeElement: (id, description) => {
        set((state) => {
          const removedEl = state.elements.get(id);
          if (!removedEl) return state;

          const newElements = new Map(state.elements);
          newElements.delete(id);
          globalSpatialIndex.remove(id);

          // Sync to Supabase in background
          import('@/lib/supabase').then(({ supabase, isSupabaseConfigured }) => {
            if (isSupabaseConfigured() && supabase) {
              supabase.from('canvas_elements').delete().eq('id', id).then(({ error }) => {
                if (error) console.error('[Store] Error deleting element from DB:', error);
              });
            }
          });

          // Broadcast deletion in realtime
          import('@/lib/realtimeSync').then(({ broadcastElementChange }) => {
            broadcastElementChange('DELETE', { id } as any);
          });

          // Create history item
          const userName = useAuthStore.getState().displayName || 'Someone';
          const typeLabel = removedEl.type === 'text' ? 'text' : removedEl.type === 'image' ? 'photo' : removedEl.type === 'polaroid' ? 'Polaroid' : 'sticker';
          const finalDesc = description || `${userName} deleted a ${typeLabel}`;

          const elementsState: Record<string, CanvasElement> = {};
          newElements.forEach((item, id) => {
            elementsState[id] = JSON.parse(JSON.stringify(item));
          });
          const strokesState = JSON.parse(JSON.stringify(state.strokes));

          const historyItem: HistoryItem = {
            id: crypto.randomUUID(),
            actionType: 'delete_element',
            description: finalDesc,
            timestamp: new Date().toISOString(),
            userName,
            elementsState,
            strokesState,
          };

          return {
            elements: newElements,
            selectedElementId: state.selectedElementId === id ? null : state.selectedElementId,
            selectedElementIds: state.selectedElementIds.filter((x) => x !== id),
            historyLog: [historyItem, ...state.historyLog.slice(0, 49)]
          };
        });
      },

      setSelectedElement: (id) => set({ 
        selectedElementId: id, 
        selectedElementIds: id ? [id] : [] 
      }),

      setSelectedElements: (ids) => set({
        selectedElementIds: ids,
        selectedElementId: ids.length > 0 ? ids[0] : null
      }),

      toggleSelectedElement: (id) => {
        set((state) => {
          const isSelected = state.selectedElementIds.includes(id);
          const newIds = isSelected
            ? state.selectedElementIds.filter(item => item !== id)
            : [...state.selectedElementIds, id];
          return {
            selectedElementIds: newIds,
            selectedElementId: newIds.length > 0 ? newIds[0] : null
          };
        });
      },

      bringToFront: (id) => {
        set((state) => {
          const el = state.elements.get(id);
          if (!el) return state;
          const newElements = new Map(state.elements);
          const updated = { ...el, zIndex: state.nextZIndex } as CanvasElement;
          newElements.set(id, updated);

          import('@/lib/supabase').then(({ supabase, isSupabaseConfigured }) => {
            const authNotebookId = useAuthStore.getState().notebookId;
            if (isSupabaseConfigured() && supabase && authNotebookId) {
              const dbRecord = {
                id: id,
                notebook_id: authNotebookId,
                type: updated.type,
                position_x: updated.x,
                position_y: updated.y,
                rotation: updated.rotation,
                scale_x: updated.scaleX,
                scale_y: updated.scaleY,
                z_index: updated.zIndex,
                data: { ...updated },
              };
              supabase.from('canvas_elements').upsert(dbRecord).then();
            }
          });

          // Broadcast update in realtime
          import('@/lib/realtimeSync').then(({ broadcastElementChange }) => {
            broadcastElementChange('UPDATE', updated);
          });

          return { elements: newElements, nextZIndex: state.nextZIndex + 1 };
        });
      },

      sendToBack: (id) => {
        set((state) => {
          const el = state.elements.get(id);
          if (!el) return state;
          const newElements = new Map(state.elements);
          const updated = { ...el, zIndex: 0 } as CanvasElement;
          newElements.set(id, updated);

          import('@/lib/supabase').then(({ supabase, isSupabaseConfigured }) => {
            const authNotebookId = useAuthStore.getState().notebookId;
            if (isSupabaseConfigured() && supabase && authNotebookId) {
              const dbRecord = {
                id: id,
                notebook_id: authNotebookId,
                type: updated.type,
                position_x: updated.x,
                position_y: updated.y,
                rotation: updated.rotation,
                scale_x: updated.scaleX,
                scale_y: updated.scaleY,
                z_index: updated.zIndex,
                data: { ...updated },
              };
              supabase.from('canvas_elements').upsert(dbRecord).then();
            }
          });

          // Broadcast update in realtime
          import('@/lib/realtimeSync').then(({ broadcastElementChange }) => {
            broadcastElementChange('UPDATE', updated);
          });

          return { elements: newElements };
        });
      },

      // ------- Strokes -------

      addStroke: (stroke) => {
        set((state) => {
          // Sync to Supabase in background
          import('@/lib/supabase').then(({ supabase, isSupabaseConfigured }) => {
            const authNotebookId = useAuthStore.getState().notebookId;
            if (isSupabaseConfigured() && supabase && authNotebookId) {
              const dbStroke = {
                id: stroke.id,
                notebook_id: authNotebookId, // Use auth store for consistency
                points: stroke.points,
                tool: stroke.tool,
                color: stroke.color,
                size: stroke.size,
                opacity: stroke.opacity,
                bounding_box: stroke.boundingBox,
                created_by: null, // No FK auth — use null to avoid FK violations
              };
              supabase.from('strokes').insert(dbStroke).then(({ error }) => {
                if (error) console.error('[Store] Error inserting stroke to DB:', error);
              });
            }
          });

          // Broadcast addition in realtime
          import('@/lib/realtimeSync').then(({ broadcastStrokeChange }) => {
            broadcastStrokeChange('INSERT', stroke);
          });

          // Create history item
          const userName = useAuthStore.getState().displayName || 'Someone';
          const description = `${userName} added a drawing`;

          const elementsState: Record<string, CanvasElement> = {};
          state.elements.forEach((item, elId) => {
            elementsState[elId] = JSON.parse(JSON.stringify(item));
          });
          const newStrokes = [...state.strokes, stroke];
          const strokesState = JSON.parse(JSON.stringify(newStrokes));

          const historyItem: HistoryItem = {
            id: crypto.randomUUID(),
            actionType: 'add_stroke',
            description,
            timestamp: new Date().toISOString(),
            userName,
            elementsState,
            strokesState,
          };

          return { 
            strokes: newStrokes,
            historyLog: [historyItem, ...state.historyLog.slice(0, 49)]
          };
        });
      },

      removeStroke: (id) => {
        set((state) => {
          // Sync to Supabase in background
          import('@/lib/supabase').then(({ supabase, isSupabaseConfigured }) => {
            if (isSupabaseConfigured() && supabase) {
              supabase.from('strokes').delete().eq('id', id).then(({ error }) => {
                if (error) console.error('[Store] Error deleting stroke from DB:', error);
              });
            }
          });

          // Broadcast deletion in realtime
          import('@/lib/realtimeSync').then(({ broadcastStrokeChange }) => {
            broadcastStrokeChange('DELETE', { id } as any);
          });

          // Create history item
          const userName = useAuthStore.getState().displayName || 'Someone';
          const description = `${userName} erased a drawing`;

          const elementsState: Record<string, CanvasElement> = {};
          state.elements.forEach((item, elId) => {
            elementsState[elId] = JSON.parse(JSON.stringify(item));
          });
          const newStrokes = state.strokes.filter((s) => s.id !== id);
          const strokesState = JSON.parse(JSON.stringify(newStrokes));

          const historyItem: HistoryItem = {
            id: crypto.randomUUID(),
            actionType: 'delete_stroke',
            description,
            timestamp: new Date().toISOString(),
            userName,
            elementsState,
            strokesState,
          };

          return { 
            strokes: newStrokes,
            historyLog: [historyItem, ...state.historyLog.slice(0, 49)]
          };
        });
      },

      // ------- Local-only Callbacks (for Remote Realtime events) -------

      receiveAddElement: (element) => {
        set((state) => {
          if (state.elements.has(element.id)) return state; // Avoid duplicate inserts
          const newElements = new Map(state.elements);
          newElements.set(element.id, element);

          globalSpatialIndex.insert(element.id, {
            x: element.x,
            y: element.y,
            width: ('width' in element ? element.width : 100) * element.scaleX,
            height: ('height' in element ? element.height : 100) * element.scaleY,
          });

          // Create history item
          const creator = element.createdBy === 'system' ? 'System' : (element.createdBy || 'Your partner');
          const typeLabel = element.type === 'text' ? 'text' : element.type === 'image' ? 'photo' : element.type === 'polaroid' ? 'Polaroid' : 'sticker';
          const description = `${creator} added a ${typeLabel}`;

          const elementsState: Record<string, CanvasElement> = {};
          newElements.forEach((item, id) => {
            elementsState[id] = JSON.parse(JSON.stringify(item));
          });
          const strokesState = JSON.parse(JSON.stringify(state.strokes));

          const historyItem: HistoryItem = {
            id: crypto.randomUUID(),
            actionType: 'add_element',
            description,
            timestamp: new Date().toISOString(),
            userName: creator,
            elementsState,
            strokesState,
          };

          const maxZ = Math.max(state.nextZIndex, element.zIndex + 1);
          return { 
            elements: newElements, 
            nextZIndex: maxZ,
            historyLog: [historyItem, ...state.historyLog.slice(0, 49)]
          };
        });
      },

      receiveUpdateElement: (id, updates) => {
        set((state) => {
          const el = state.elements.get(id);
          if (!el) return state;

          // Only apply remote updates if they are newer than our local state.
          // This prevents a partner's stale broadcast from overwriting a local
          // drag-in-progress or a more recent local edit.
          if (updates.updatedAt && el.updatedAt) {
            if (new Date(updates.updatedAt).getTime() <= new Date(el.updatedAt).getTime()) {
              return state;
            }
          }

          // Optimization: If coordinates, rotation, scale, zIndex, and content match exactly,
          // ignore the update to avoid triggering redundant React re-renders.
          const isIdentical =
            el.x === updates.x &&
            el.y === updates.y &&
            el.rotation === updates.rotation &&
            el.scaleX === updates.scaleX &&
            el.scaleY === updates.scaleY &&
            el.zIndex === updates.zIndex &&
            (!('text' in updates) || !('text' in el) || el.text === updates.text) &&
            (!('imageUrl' in updates) || !('imageUrl' in el) || el.imageUrl === updates.imageUrl);

          if (isIdentical) {
            return state;
          }

          const newElements = new Map(state.elements);
          const updated = { ...el, ...updates } as CanvasElement;
          newElements.set(id, updated);

          globalSpatialIndex.update(id, {
            x: updated.x,
            y: updated.y,
            width: ('width' in updated ? updated.width : 100) * updated.scaleX,
            height: ('height' in updated ? updated.height : 100) * updated.scaleY,
          });

          return { elements: newElements };
        });
      },

      receiveRemoveElement: (id) => {
        set((state) => {
          const removedEl = state.elements.get(id);
          if (!removedEl) return state;

          const newElements = new Map(state.elements);
          newElements.delete(id);
          globalSpatialIndex.remove(id);

          // Create history item
          const creator = removedEl.createdBy || 'Your partner';
          const typeLabel = removedEl.type === 'text' ? 'text' : removedEl.type === 'image' ? 'photo' : removedEl.type === 'polaroid' ? 'Polaroid' : 'sticker';
          const description = `${creator} deleted a ${typeLabel}`;

          const elementsState: Record<string, CanvasElement> = {};
          newElements.forEach((item, elId) => {
            elementsState[elId] = JSON.parse(JSON.stringify(item));
          });
          const strokesState = JSON.parse(JSON.stringify(state.strokes));

          const historyItem: HistoryItem = {
            id: crypto.randomUUID(),
            actionType: 'delete_element',
            description,
            timestamp: new Date().toISOString(),
            userName: creator,
            elementsState,
            strokesState,
          };

          return {
            elements: newElements,
            selectedElementId: state.selectedElementId === id ? null : state.selectedElementId,
            historyLog: [historyItem, ...state.historyLog.slice(0, 49)]
          };
        });
      },

      receiveAddStroke: (stroke) => {
        set((state) => {
          if (state.strokes.some((s) => s.id === stroke.id)) return state;
          
          const newStrokes = [...state.strokes, stroke];
          
          // Create history item
          const creator = stroke.createdBy || 'Your partner';
          const description = `${creator} added a drawing`;

          const elementsState: Record<string, CanvasElement> = {};
          state.elements.forEach((item, elId) => {
            elementsState[elId] = JSON.parse(JSON.stringify(item));
          });
          const strokesState = JSON.parse(JSON.stringify(newStrokes));

          const historyItem: HistoryItem = {
            id: crypto.randomUUID(),
            actionType: 'add_stroke',
            description,
            timestamp: new Date().toISOString(),
            userName: creator,
            elementsState,
            strokesState,
          };

          return { 
            strokes: newStrokes,
            historyLog: [historyItem, ...state.historyLog.slice(0, 49)]
          };
        });
      },

      receiveRemoveStroke: (id) => {
        set((state) => {
          const exists = state.strokes.some((s) => s.id === id);
          if (!exists) return state;

          const newStrokes = state.strokes.filter((s) => s.id !== id);

          // Create history item
          const description = `Drawing erased`;

          const elementsState: Record<string, CanvasElement> = {};
          state.elements.forEach((item, elId) => {
            elementsState[elId] = JSON.parse(JSON.stringify(item));
          });
          const strokesState = JSON.parse(JSON.stringify(newStrokes));

          const historyItem: HistoryItem = {
            id: crypto.randomUUID(),
            actionType: 'delete_stroke',
            description,
            timestamp: new Date().toISOString(),
            userName: 'Eraser',
            elementsState,
            strokesState,
          };

          return { 
            strokes: newStrokes,
            historyLog: [historyItem, ...state.historyLog.slice(0, 49)]
          };
        });
      },

      // ------- Supabase Data Loading -------

      loadNotebookData: async (notebookId) => {
        const { supabase, isSupabaseConfigured } = await import('@/lib/supabase');
        if (!isSupabaseConfigured() || !supabase) {
          console.log('[Store] Supabase not configured — running in offline mode');
          return;
        }

        try {
          // 1. Fetch canvas elements
          const { data: elementsData, error: elementsError } = await supabase
              .from('canvas_elements')
              .select('*')
              .eq('notebook_id', notebookId);

          if (elementsError) {
            console.error('[Store] Error loading canvas elements:', elementsError);
          }

          // 2. Fetch strokes
          const { data: strokesData, error: strokesError } = await supabase
              .from('strokes')
              .select('*')
              .eq('notebook_id', notebookId);

          if (strokesError) {
            console.error('[Store] Error loading strokes:', strokesError);
          }

          const elementsMap = new Map<string, CanvasElement>();
          let maxZIndex = 1;
          let loadedCheckpoints: Checkpoint[] = [];

          if (elementsData) {
            elementsData.forEach((row) => {
              if (row.id === 'notebook-checkpoints-data') {
                try {
                  loadedCheckpoints = JSON.parse((row.data as any).text || '[]');
                } catch (e) {
                  console.error('Failed to parse checkpoints data:', e);
                }
                return; // Skip loading checkpoints as visual canvas elements
              }
              const element = {
                ...(row.data as any),
                id: row.id,
                type: row.type as any,
                x: row.position_x,
                y: row.position_y,
                rotation: row.rotation,
                scaleX: row.scale_x,
                scaleY: row.scale_y,
                zIndex: row.z_index,
                createdBy: row.created_by || 'offline',
                createdAt: row.created_at,
                updatedAt: row.updated_at,
              } as CanvasElement;
              elementsMap.set(row.id, element);
              if (row.z_index > maxZIndex) {
                maxZIndex = row.z_index;
              }
            });
          }

          const strokes: StrokeElement[] = [];
          if (strokesData) {
            strokesData.forEach((row) => {
              const stroke: StrokeElement = {
                id: row.id,
                notebookId: row.notebook_id,
                points: row.points as any,
                tool: row.tool as any,
                color: row.color,
                size: row.size,
                opacity: row.opacity,
                boundingBox: row.bounding_box as any,
                createdBy: row.created_by || 'offline',
                createdAt: row.created_at,
              };
              strokes.push(stroke);
            });
          }

          // Rebuild spatial index
          globalSpatialIndex.clear();
          elementsMap.forEach((element) => {
            globalSpatialIndex.insert(element.id, {
              x: element.x,
              y: element.y,
              width: ('width' in element ? element.width : 100) * element.scaleX,
              height: ('height' in element ? element.height : 100) * element.scaleY,
            });
          });

          // If this is a new empty notebook (in the DB), upload local elements (or default letter)
          if (elementsMap.size === 0 && strokes.length === 0) {
            const localElements = get().elements;
            if (localElements && localElements.size > 0) {
              console.log('[Store] DB is empty but local store has elements. Uploading local elements...');
              const dbElements = Array.from(localElements.values()).map((el) => ({
                id: el.id,
                notebook_id: notebookId,
                type: el.type,
                position_x: el.x,
                position_y: el.y,
                rotation: el.rotation,
                scale_x: el.scaleX,
                scale_y: el.scaleY,
                z_index: el.zIndex,
                created_by: el.createdBy || null,
                data: { ...el },
              }));
              if (dbElements.length > 0) {
                await supabase.from('canvas_elements').insert(dbElements).then();
              }
              localElements.forEach((el, id) => {
                elementsMap.set(id, el);
              });
            } else {
              const letter = createDefaultBirthdayLetter();
              elementsMap.set(letter.id, letter);
              globalSpatialIndex.insert(letter.id, {
                x: letter.x,
                y: letter.y,
                width: ('width' in letter ? letter.width : 100) * letter.scaleX,
                height: ('height' in letter ? letter.height : 100) * letter.scaleY,
              });

              // Write it to database
              const dbElement = {
                id: letter.id,
                notebook_id: notebookId,
                type: letter.type,
                position_x: letter.x,
                position_y: letter.y,
                rotation: letter.rotation,
                scale_x: letter.scaleX,
                scale_y: letter.scaleY,
                z_index: letter.zIndex,
                created_by: null,
                data: { ...letter },
              };
              await supabase.from('canvas_elements').insert(dbElement).then();
            }
          }

          // Push initial history item
          const initialHistoryItem: HistoryItem = {
            id: crypto.randomUUID(),
            actionType: 'add_element',
            description: 'Notebook loaded',
            timestamp: new Date().toISOString(),
            userName: 'System',
            elementsState: Object.fromEntries(elementsMap.entries()),
            strokesState: strokes,
          };

          set({
            elements: elementsMap,
            strokes,
            checkpoints: loadedCheckpoints.length > 0 ? loadedCheckpoints : get().checkpoints,
            nextZIndex: maxZIndex + 1,
            selectedElementId: null,
            historyLog: [initialHistoryItem],
            redoStack: [],
          });

          console.log('[Store] Loaded from Supabase:', elementsMap.size, 'elements and', strokes.length, 'strokes');
        } catch (err) {
          console.error('[Store] Failed to load data from Supabase:', err);
        }
      },

      // ------- Checkpoints -------

      addCheckpoint: (name) => {
        const { camera } = get();
        const userName = useAuthStore.getState().displayName || 'Someone';
        const newCheckpoint: Checkpoint = {
          id: crypto.randomUUID(),
          name,
          camera: { ...camera },
          timestamp: new Date().toISOString(),
          createdBy: userName,
        };
        const nextCheckpoints = [...get().checkpoints, newCheckpoint];
        set({ checkpoints: nextCheckpoints });
        broadcastCheckpoint('ADD', newCheckpoint);
        syncCheckpointsToDb(nextCheckpoints);
      },

      removeCheckpoint: (id) => {
        const cp = get().checkpoints.find((c) => c.id === id);
        const nextCheckpoints = get().checkpoints.filter((cp) => cp.id !== id);
        set({ checkpoints: nextCheckpoints });
        if (cp) {
          broadcastCheckpoint('REMOVE', cp);
        }
        syncCheckpointsToDb(nextCheckpoints);
      },

      receiveCheckpoint: (checkpoint) => {
        set((s) => {
          if (s.checkpoints.some((c) => c.id === checkpoint.id)) return s;
          return { checkpoints: [...s.checkpoints, checkpoint] };
        });
      },

      receiveRemoveCheckpoint: (id) => {
        set((s) => ({ checkpoints: s.checkpoints.filter((cp) => cp.id !== id) }));
      },

      // ------- History & Rollback -------

      pushHistory: (actionType, description) => {
        const state = get();
        const userName = useAuthStore.getState().displayName || 'Someone';

        // Deep copy elements Map to a serializable object
        const elementsState: Record<string, CanvasElement> = {};
        state.elements.forEach((el, id) => {
          elementsState[id] = JSON.parse(JSON.stringify(el));
        });

        // Deep copy strokes
        const strokesState: StrokeElement[] = JSON.parse(JSON.stringify(state.strokes));

        const newItem: HistoryItem = {
          id: crypto.randomUUID(),
          actionType,
          description,
          timestamp: new Date().toISOString(),
          userName,
          elementsState,
          strokesState,
        };

        set((s) => ({
          historyLog: [newItem, ...s.historyLog.slice(0, 49)], // Keep last 50 edits
        }));
      },

      rollbackTo: async (historyItemId) => {
        const state = get();
        const item = state.historyLog.find((h) => h.id === historyItemId);
        if (!item) return;

        // Rebuild elements Map
        const elementsMap = new Map<string, CanvasElement>();
        Object.entries(item.elementsState).forEach(([id, el]) => {
          elementsMap.set(id, el);
        });

        const strokes = item.strokesState;

        // Rebuild spatial index
        globalSpatialIndex.clear();
        elementsMap.forEach((el) => {
          globalSpatialIndex.insert(el.id, {
            x: el.x,
            y: el.y,
            width: ('width' in el ? el.width : 100) * el.scaleX,
            height: ('height' in el ? el.height : 100) * el.scaleY,
          });
        });

        // Update local store state
        set({
          elements: elementsMap,
          strokes,
          selectedElementId: null,
        });

        // Sync to database
        const { supabase, isSupabaseConfigured } = await import('@/lib/supabase');
        const notebookId = useAuthStore.getState().notebookId;

        if (isSupabaseConfigured() && supabase && notebookId) {
          try {
            // Delete all current database elements (except checkpoints metadata) and strokes for this notebook
            await supabase.from('canvas_elements').delete().eq('notebook_id', notebookId).neq('id', 'notebook-checkpoints-data');
            await supabase.from('strokes').delete().eq('notebook_id', notebookId);

            // Batch insert canvas elements
            const dbElements = Array.from(elementsMap.values()).map((el) => ({
              id: el.id,
              notebook_id: notebookId,
              type: el.type,
              position_x: el.x,
              position_y: el.y,
              rotation: el.rotation,
              scale_x: el.scaleX,
              scale_y: el.scaleY,
              z_index: el.zIndex,
              created_by: el.createdBy || null,
              data: { ...el },
            }));

            if (dbElements.length > 0) {
              await supabase.from('canvas_elements').insert(dbElements);
            }

            // Batch insert strokes
            const dbStrokes = strokes.map((s) => ({
              id: s.id,
              notebook_id: notebookId,
              points: s.points,
              tool: s.tool,
              color: s.color,
              size: s.size,
              opacity: s.opacity,
              bounding_box: s.boundingBox,
              created_by: s.createdBy || null,
            }));

            if (dbStrokes.length > 0) {
              await supabase.from('strokes').insert(dbStrokes);
            }

            // Broadcast rollback event
            const { broadcastRollback } = await import('@/lib/realtimeSync');
            broadcastRollback();

            console.log('[Store] Successfully rolled back to:', item.description);
          } catch (err) {
            console.error('[Store] Database error during rollback:', err);
          }
        }
      },

      // ------- Undo/Redo -------

      pushUndo: (action) => {}, // Kept for interface compatibility but unused

      undo: async () => {
        const state = get();
        if (state.historyLog.length <= 1) return; // Nothing to undo (only loaded/current state exists)

        // Move current state to redoStack
        const currentState = state.historyLog[0];
        const previousState = state.historyLog[1];

        // Rebuild elements Map
        const elementsMap = new Map<string, CanvasElement>();
        Object.entries(previousState.elementsState).forEach(([id, el]) => {
          elementsMap.set(id, el as CanvasElement);
        });
        const strokes = previousState.strokesState;

        // Rebuild spatial index
        globalSpatialIndex.clear();
        elementsMap.forEach((el) => {
          globalSpatialIndex.insert(el.id, {
            x: el.x,
            y: el.y,
            width: ('width' in el ? el.width : 100) * el.scaleX,
            height: ('height' in el ? el.height : 100) * el.scaleY,
          });
        });

        // Set state
        set({
          elements: elementsMap,
          strokes,
          selectedElementId: null,
          historyLog: state.historyLog.slice(1),
          redoStack: [...state.redoStack, currentState as any],
        });

        // Sync to database and broadcast
        await syncStateToDbAndBroadcast(elementsMap, strokes);
      },

      redo: async () => {
        const state = get();
        if (state.redoStack.length === 0) return;

        // Retrieve last undone state
        const nextState = state.redoStack[state.redoStack.length - 1] as any;
        const newRedoStack = state.redoStack.slice(0, -1);

        // Rebuild elements Map
        const elementsMap = new Map<string, CanvasElement>();
        Object.entries(nextState.elementsState).forEach(([id, el]) => {
          elementsMap.set(id, el as CanvasElement);
        });
        const strokes = nextState.strokesState;

        // Rebuild spatial index
        globalSpatialIndex.clear();
        elementsMap.forEach((el) => {
          globalSpatialIndex.insert(el.id, {
            x: el.x,
            y: el.y,
            width: ('width' in el ? el.width : 100) * el.scaleX,
            height: ('height' in el ? el.height : 100) * el.scaleY,
          });
        });

        // Set state
        set({
          elements: elementsMap,
          strokes,
          selectedElementId: null,
          historyLog: [nextState, ...state.historyLog],
          redoStack: newRedoStack,
        });

        // Sync to database and broadcast
        await syncStateToDbAndBroadcast(elementsMap, strokes);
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
        historyLog: state.historyLog,
        camera: state.camera,
        nextZIndex: state.nextZIndex,
      }),
    }
  )
);

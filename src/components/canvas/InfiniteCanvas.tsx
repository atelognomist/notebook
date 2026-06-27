'use client';

// ============================================================================
// Infinite Canvas — Our Infinite Notebook
// ============================================================================
// Core canvas wrapping Konva Stage with infinite pan/zoom and camera inertia.
// Event handling is carefully separated: Stage handles panning only,
// DrawingLayer handles its own events via an internal hit rect.
// ============================================================================

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Stage, Layer, Rect } from 'react-konva';
import type Konva from 'konva';
import { useCanvasStore } from '@/store/canvasStore';
import { useDrawingStore } from '@/store/drawingStore';
import { useAuthStore } from '@/store/authStore';
import NotebookPaper from './NotebookPaper';
import DrawingLayer from '@/components/drawing/DrawingLayer';
import ElementsLayer from '@/components/canvas/ElementsLayer';
import { broadcastCursor } from '@/lib/realtimeSync';

const ZOOM_SPEED = 1.08;
const MIN_SCALE = 0.1;
const MAX_SCALE = 5;
const INERTIA_FRICTION = 0.92;
const INERTIA_MIN_VELOCITY = 0.5;

const DRAWING_TOOLS = ['pen', 'pencil', 'marker', 'highlighter', 'brush', 'eraser'];

const getTouchDistance = (t1: { clientX: number; clientY: number }, t2: { clientX: number; clientY: number }) => {
  const dx = t1.clientX - t2.clientX;
  const dy = t1.clientY - t2.clientY;
  return Math.sqrt(dx * dx + dy * dy);
};

const getTouchCenter = (t1: { clientX: number; clientY: number }, t2: { clientX: number; clientY: number }) => {
  return {
    x: (t1.clientX + t2.clientX) / 2,
    y: (t1.clientY + t2.clientY) / 2,
  };
};

export default function InfiniteCanvas() {
  const camera = useCanvasStore((s) => s.camera);
  const setCamera = useCanvasStore((s) => s.setCamera);
  const setViewportSize = useCanvasStore((s) => s.setViewportSize);
  const activeTool = useDrawingStore((s) => s.activeTool);
  const memberId = useAuthStore((s) => s.memberId);
  const displayName = useAuthStore((s) => s.displayName);

  const stageRef = useRef<Konva.Stage | null>(null);
  const [dimensions, setDimensions] = useState({ width: 1, height: 1 });
  const [selectionBox, setSelectionBox] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const setSelectedElements = useCanvasStore((s) => s.setSelectedElements);

  // Panning state (refs to avoid re-renders during drag)
  const isPanning = useRef(false);
  const lastPointer = useRef({ x: 0, y: 0 });
  const velocity = useRef({ x: 0, y: 0 });
  const animFrameId = useRef<number>(0);
  const lastBroadcastTime = useRef<number>(0);

  // Touch gesture refs for mobile pinch-to-zoom / pan
  const touchStartDist = useRef<number | null>(null);
  const touchStartScale = useRef<number>(1);
  const touchStartCenter = useRef<{ x: number; y: number } | null>(null);
  const touchStartCamera = useRef<{ x: number; y: number } | null>(null);

  const isDrawingTool = DRAWING_TOOLS.includes(activeTool);

  // --- Window resize ---
  useEffect(() => {
    const updateSize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setDimensions({ width: w, height: h });
      setViewportSize(w, h);
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [setViewportSize]);

  // --- Keyboard Delete Shortcut ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const state = useCanvasStore.getState();
      const selectedIds = state.selectedElementIds;
      if (selectedIds.length === 0) return;

      // Don't delete if user is typing in a textarea, input, or contenteditable field
      const activeEl = document.activeElement;
      const isTyping = activeEl && (
        activeEl.tagName === 'INPUT' || 
        activeEl.tagName === 'TEXTAREA' || 
        activeEl.getAttribute('contenteditable') === 'true'
      );
      if (isTyping) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        // Remove all selected elements
        const userName = useAuthStore.getState().displayName || 'Someone';
        selectedIds.forEach((id) => {
          state.removeElement(id, `${userName} deleted selection`);
        });
        state.setSelectedElements([]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // --- Mouse wheel & Trackpad Zoom/Pan ---
  const handleWheel = useCallback(
    (e: Konva.KonvaEventObject<WheelEvent>) => {
      e.evt.preventDefault();
      const stage = stageRef.current;
      if (!stage) return;

      // Blur active editor to save and close it when user zooms/scrolls
      const activeEl = document.activeElement;
      if (activeEl && (activeEl.tagName === 'TEXTAREA' || activeEl.getAttribute('contenteditable') === 'true')) {
        (activeEl as HTMLElement).blur();
      }

      const oldScale = camera.scale;

      if (e.evt.ctrlKey) {
        // --- ZOOM (Pinch-to-zoom or Ctrl+Scroll) ---
        const pointer = stage.getPointerPosition();
        if (!pointer) return;

        // Smooth zoom factor based on deltaY, clamped to prevent extreme scaling
        const delta = Math.max(-50, Math.min(50, e.evt.deltaY));
        const zoomFactor = Math.exp(-delta * 0.015);
        const newScale = Math.max(MIN_SCALE, Math.min(oldScale * zoomFactor, MAX_SCALE));

        const mouseWorldX = (pointer.x - camera.x) / oldScale;
        const mouseWorldY = (pointer.y - camera.y) / oldScale;

        setCamera({
          x: pointer.x - mouseWorldX * newScale,
          y: pointer.y - mouseWorldY * newScale,
          scale: newScale,
        });
      } else {
        // --- PAN (Two-finger swipe or standard scroll) ---
        setCamera({
          x: camera.x - e.evt.deltaX,
          y: camera.y - e.evt.deltaY,
        });
      }
    },
    [camera, setCamera]
  );

  // --- Konva Stage Panning (bypasses drawing and allows shape events to work) ---
  const handleStageMouseDown = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
      const stage = stageRef.current;
      if (!stage) return;

      // Blur active editor when user clicks or touches the canvas stage
      const activeEl = document.activeElement;
      if (activeEl && (activeEl.tagName === 'TEXTAREA' || activeEl.getAttribute('contenteditable') === 'true')) {
        (activeEl as HTMLElement).blur();
      }

      // Handle multi-touch (pinch zoom / pan) initialization
      const touches = e.evt && 'touches' in e.evt ? (e.evt as any).touches : null;
      if (touches && touches.length === 2) {
        isPanning.current = false;
        const currentDist = getTouchDistance(touches[0], touches[1]);
        touchStartDist.current = currentDist;
        touchStartScale.current = useCanvasStore.getState().camera.scale;
        touchStartCenter.current = getTouchCenter(touches[0], touches[1]);
        touchStartCamera.current = {
          x: useCanvasStore.getState().camera.x,
          y: useCanvasStore.getState().camera.y,
        };
        return;
      }

      if (isDrawingTool) return;

      const isStage = e.target === stage;

      // Selection box initiation in select mode on empty canvas
      if (activeTool === 'select' && isStage) {
        const pointer = stage.getPointerPosition();
        if (pointer) {
          const worldStart = {
            x: (pointer.x - camera.x) / camera.scale,
            y: (pointer.y - camera.y) / camera.scale
          };
          setSelectionBox({ x1: worldStart.x, y1: worldStart.y, x2: worldStart.x, y2: worldStart.y });
          return;
        }
      }

      // Deselect when clicking empty space (the Stage itself)
      if (isStage) {
        useCanvasStore.getState().setSelectedElements([]);
      }

      // We only pan if activeTool is 'pan' or we clicked on empty space (Stage background)
      const shouldPan = activeTool === 'pan' || (isStage && activeTool !== 'select');
      if (!shouldPan) return;

      const pos = stage.getPointerPosition();
      if (!pos) return;

      isPanning.current = true;
      lastPointer.current = { x: pos.x, y: pos.y };
      velocity.current = { x: 0, y: 0 };

      if (animFrameId.current) {
        cancelAnimationFrame(animFrameId.current);
        animFrameId.current = 0;
      }
    },
    [isDrawingTool, activeTool, camera]
  );

  const handleStageMouseMove = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
      // Broadcast cursor position
      const stageObj = stageRef.current;
      if (stageObj && memberId) {
        const pos = stageObj.getPointerPosition();
        if (pos) {
          const now = Date.now();
          if (now - lastBroadcastTime.current > 40) { // ~25fps throttle
            lastBroadcastTime.current = now;
            const currentCamera = useCanvasStore.getState().camera;
            const worldX = (pos.x - currentCamera.x) / currentCamera.scale;
            const worldY = (pos.y - currentCamera.y) / currentCamera.scale;
            broadcastCursor(memberId, displayName || 'Visitor', worldX, worldY);
          }
        }
      }

      // If selection box is drawing
      if (selectionBox && stageObj) {
        const pointer = stageObj.getPointerPosition();
        if (pointer) {
          const worldCurrent = {
            x: (pointer.x - camera.x) / camera.scale,
            y: (pointer.y - camera.y) / camera.scale
          };
          setSelectionBox((prev) => prev ? { ...prev, x2: worldCurrent.x, y2: worldCurrent.y } : null);
        }
        return;
      }

      const touches = e.evt && 'touches' in e.evt ? (e.evt as any).touches : null;

      if (touches && touches.length === 2) {
        if (!touchStartDist.current || !touchStartCenter.current || !touchStartCamera.current) return;

        const stage = stageRef.current;
        if (!stage) return;
        const stageBox = stage.container().getBoundingClientRect();

        const currentDist = getTouchDistance(touches[0], touches[1]);
        const currentCenter = getTouchCenter(touches[0], touches[1]);

        // Scale zoom
        const scaleFactor = currentDist / touchStartDist.current;
        const newScale = Math.max(MIN_SCALE, Math.min(touchStartScale.current * scaleFactor, MAX_SCALE));

        // Pan displacement
        const centerWorldX = (touchStartCenter.current.x - stageBox.left - touchStartCamera.current.x) / touchStartScale.current;
        const centerWorldY = (touchStartCenter.current.y - stageBox.top - touchStartCamera.current.y) / touchStartScale.current;

        setCamera({
          x: currentCenter.x - stageBox.left - centerWorldX * newScale,
          y: currentCenter.y - stageBox.top - centerWorldY * newScale,
          scale: newScale,
        });
        return;
      }

      if (!isPanning.current) return;

      const stage = stageRef.current;
      if (!stage) return;
      const pos = stage.getPointerPosition();
      if (!pos) return;

      const dx = pos.x - lastPointer.current.x;
      const dy = pos.y - lastPointer.current.y;
      velocity.current = { x: dx, y: dy };
      lastPointer.current = { x: pos.x, y: pos.y };

      const state = useCanvasStore.getState();
      setCamera({
        x: state.camera.x + dx,
        y: state.camera.y + dy,
      });
    },
    [setCamera, memberId, displayName, selectionBox, camera]
  );

  const handleStageMouseUp = useCallback(() => {
    // Clear touch gesture tracking
    touchStartDist.current = null;
    touchStartCenter.current = null;
    touchStartCamera.current = null;

    if (selectionBox) {
      setSelectionBox(null);
      const x1 = Math.min(selectionBox.x1, selectionBox.x2);
      const y1 = Math.min(selectionBox.y1, selectionBox.y2);
      const x2 = Math.max(selectionBox.x1, selectionBox.x2);
      const y2 = Math.max(selectionBox.y1, selectionBox.y2);

      // Minimum selection box width/height threshold to prevent selection clear on micro-clicks
      const dist = Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
      if (dist < 4) return;

      const state = useCanvasStore.getState();
      const allElements = Array.from(state.elements.values());
      const matchingIds: string[] = [];

      allElements.forEach((el) => {
        const elWidth = ('width' in el ? el.width : 100) * el.scaleX;
        const elHeight = ('height' in el ? el.height : 100) * el.scaleY;
        const elX2 = el.x + elWidth;
        const elY2 = el.y + elHeight;

        const overlapX = el.x <= x2 && elX2 >= x1;
        const overlapY = el.y <= y2 && elY2 >= y1;

        if (overlapX && overlapY) {
          matchingIds.push(el.id);
        }
      });

      setSelectedElements(matchingIds);
      return;
    }

    if (!isPanning.current) return;
    isPanning.current = false;

    // Apply inertia decay
    const applyInertia = () => {
      velocity.current.x *= INERTIA_FRICTION;
      velocity.current.y *= INERTIA_FRICTION;

      if (
        Math.abs(velocity.current.x) < INERTIA_MIN_VELOCITY &&
        Math.abs(velocity.current.y) < INERTIA_MIN_VELOCITY
      ) {
        animFrameId.current = 0;
        return;
      }

      const state = useCanvasStore.getState();
      setCamera({
        x: state.camera.x + velocity.current.x,
        y: state.camera.y + velocity.current.y,
      });
      animFrameId.current = requestAnimationFrame(applyInertia);
    };

    if (
      Math.abs(velocity.current.x) > INERTIA_MIN_VELOCITY ||
      Math.abs(velocity.current.y) > INERTIA_MIN_VELOCITY
    ) {
      animFrameId.current = requestAnimationFrame(applyInertia);
    }
  }, [setCamera, selectionBox, setSelectedElements]);

  useEffect(() => {
    return () => {
      if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
    };
  }, []);

  // Cursor
  const cursor = isDrawingTool ? 'crosshair'
    : activeTool === 'text' ? 'text'
    : activeTool === 'pan' ? 'grab' : 'default';

  return (
    <div
      className="fixed inset-0 overflow-hidden"
      style={{ cursor, touchAction: 'none' }}
    >
      <Stage
        ref={stageRef}
        width={dimensions.width}
        height={dimensions.height}
        x={camera.x}
        y={camera.y}
        scaleX={camera.scale}
        scaleY={camera.scale}
        onWheel={handleWheel}
        onMouseDown={handleStageMouseDown}
        onMouseMove={handleStageMouseMove}
        onMouseUp={handleStageMouseUp}
        onTouchStart={handleStageMouseDown}
        onTouchMove={handleStageMouseMove}
        onTouchEnd={handleStageMouseUp}
      >
        <NotebookPaper />
        <ElementsLayer />
        <DrawingLayer stageRef={stageRef} />
        {selectionBox && (
          <Layer>
            <Rect
              x={Math.min(selectionBox.x1, selectionBox.x2)}
              y={Math.min(selectionBox.y1, selectionBox.y2)}
              width={Math.abs(selectionBox.x2 - selectionBox.x1)}
              height={Math.abs(selectionBox.y2 - selectionBox.y1)}
              fill="rgba(201, 120, 58, 0.05)"
              stroke="#c9783a"
              strokeWidth={1.5 / camera.scale}
              dash={[4 / camera.scale, 4 / camera.scale]}
            />
          </Layer>
        )}
      </Stage>
    </div>
  );
}

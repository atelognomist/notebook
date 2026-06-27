'use client';

// ============================================================================
// Drawing Layer — Our Infinite Notebook
// ============================================================================
// Freehand drawing on the canvas. Uses a large transparent Rect as the
// hit region (Konva Layers without shapes can't receive pointer events).
// ============================================================================

import React, { useCallback, useRef } from 'react';
import { Layer, Line, Rect } from 'react-konva';
import type Konva from 'konva';
import { useCanvasStore } from '@/store/canvasStore';
import { useDrawingStore } from '@/store/drawingStore';
import { useAuthStore } from '@/store/authStore';
import { getBrushConfig, flattenPoints } from '@/components/drawing/BrushEngine';
import type { DrawingTool, StrokePoint } from '@/types';

const DRAWING_TOOLS: string[] = ['pen', 'pencil', 'marker', 'highlighter', 'brush', 'eraser'];

// A very large world-space rect to ensure we can always capture events
const HIT_RECT_SIZE = 100000;

interface Props {
  stageRef: React.RefObject<Konva.Stage | null>;
}

export default function DrawingLayer({ stageRef }: Props) {
  const camera = useCanvasStore((s) => s.camera);
  const addStroke = useCanvasStore((s) => s.addStroke);
  const strokes = useCanvasStore((s) => s.strokes);

  const activeTool = useDrawingStore((s) => s.activeTool);
  const color = useDrawingStore((s) => s.color);
  const size = useDrawingStore((s) => s.size);
  const opacity = useDrawingStore((s) => s.opacity);
  const isDrawing = useDrawingStore((s) => s.isDrawing);
  const currentStrokePoints = useDrawingStore((s) => s.currentStrokePoints);
  const startStroke = useDrawingStore((s) => s.startStroke);
  const addPoint = useDrawingStore((s) => s.addPoint);
  const endStroke = useDrawingStore((s) => s.endStroke);

  const notebookId = useAuthStore((s) => s.notebookId);
  const memberId = useAuthStore((s) => s.memberId);

  const isDrawingTool = DRAWING_TOOLS.includes(activeTool);
  const drawingRef = useRef(false);

  /** Convert stage pointer position → world coordinates */
  const getWorldPoint = useCallback((): StrokePoint => {
    const stage = stageRef.current;
    if (!stage) return { x: 0, y: 0, pressure: 0.5 };
    const pos = stage.getPointerPosition();
    if (!pos) return { x: 0, y: 0, pressure: 0.5 };
    const cam = useCanvasStore.getState().camera;
    return {
      x: (pos.x - cam.x) / cam.scale,
      y: (pos.y - cam.y) / cam.scale,
      pressure: 0.5,
    };
  }, [stageRef]);

  const handleMouseDown = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
      if (!isDrawingTool) return;
      // If it's a touch event with 2 or more touches, ignore drawing so stage can zoom/pan
      if (e.evt && 'touches' in e.evt && (e.evt as any).touches.length >= 2) {
        return;
      }
      e.cancelBubble = true;
      drawingRef.current = true;
      const point = getWorldPoint();
      startStroke(point);
    },
    [isDrawingTool, getWorldPoint, startStroke]
  );

  const handleMouseMove = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
      if (!drawingRef.current || !isDrawingTool) return;
      // If it's a touch event with 2 or more touches, cancel active drawing
      if (e.evt && 'touches' in e.evt && (e.evt as any).touches.length >= 2) {
        drawingRef.current = false;
        endStroke(notebookId || '', memberId || '');
        return;
      }
      e.cancelBubble = true;
      const point = getWorldPoint();
      addPoint(point);
    },
    [isDrawingTool, getWorldPoint, addPoint, endStroke, notebookId, memberId]
  );

  const handleMouseUp = useCallback(() => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const stroke = endStroke(notebookId || '', memberId || '');
    if (stroke) {
      addStroke(stroke);
    }
  }, [endStroke, notebookId, memberId, addStroke]);

  const brushConfig = isDrawingTool ? getBrushConfig(activeTool as DrawingTool) : null;

  return (
    <Layer>
      {/* CRITICAL: Transparent hit region. Without this, the Layer receives no events. */}
      <Rect
        x={-HIT_RECT_SIZE / 2}
        y={-HIT_RECT_SIZE / 2}
        width={HIT_RECT_SIZE}
        height={HIT_RECT_SIZE}
        fill="transparent"
        listening={isDrawingTool}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onTouchStart={handleMouseDown}
        onTouchMove={handleMouseMove}
        onTouchEnd={handleMouseUp}
      />

      {/* Completed strokes */}
      {strokes.map((stroke) => {
        const config = getBrushConfig(stroke.tool);
        return (
          <Line
            key={stroke.id}
            points={flattenPoints(stroke.points)}
            stroke={stroke.tool === 'eraser' ? '#f5efe0' : stroke.color}
            strokeWidth={stroke.size * config.widthMultiplier}
            opacity={stroke.opacity * config.opacityMultiplier}
            tension={config.tension}
            lineCap={config.lineCap}
            lineJoin={config.lineJoin}
            shadowBlur={config.shadowBlur}
            shadowColor={config.shadowColor}
            globalCompositeOperation={config.globalCompositeOperation}
            perfectDrawEnabled={false}
            listening={false}
          />
        );
      })}

      {/* Active stroke being drawn */}
      {isDrawing && currentStrokePoints.length > 1 && brushConfig && (
        <Line
          points={flattenPoints(currentStrokePoints)}
          stroke={activeTool === 'eraser' ? '#f5efe0' : color}
          strokeWidth={size * brushConfig.widthMultiplier}
          opacity={opacity * brushConfig.opacityMultiplier}
          tension={brushConfig.tension}
          lineCap={brushConfig.lineCap}
          lineJoin={brushConfig.lineJoin}
          shadowBlur={brushConfig.shadowBlur}
          shadowColor={brushConfig.shadowColor}
          globalCompositeOperation={brushConfig.globalCompositeOperation}
          perfectDrawEnabled={false}
          listening={false}
        />
      )}
    </Layer>
  );
}

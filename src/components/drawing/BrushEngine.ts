// ============================================================================
// Brush Engine — Our Infinite Notebook
// ============================================================================
// Brush configuration and rendering utilities for all drawing tools.
// Each tool has distinct visual characteristics to feel hand-made.
// ============================================================================

import type { DrawingTool, BrushConfig, StrokePoint } from '@/types';

/**
 * Get the Konva line rendering config for a given brush tool.
 */
export function getBrushConfig(tool: DrawingTool): BrushConfig {
  switch (tool) {
    case 'pen':
      return {
        lineCap: 'round',
        lineJoin: 'round',
        tension: 0.5,
        globalCompositeOperation: 'source-over',
        shadowBlur: 0,
        shadowColor: 'transparent',
        opacityMultiplier: 1,
        widthMultiplier: 1,
      };

    case 'pencil':
      return {
        lineCap: 'round',
        lineJoin: 'round',
        tension: 0.3,
        globalCompositeOperation: 'source-over',
        shadowBlur: 0.5,
        shadowColor: 'rgba(0,0,0,0.15)',
        opacityMultiplier: 0.85,
        widthMultiplier: 0.8,
      };

    case 'marker':
      return {
        lineCap: 'butt',
        lineJoin: 'bevel',
        tension: 0.4,
        globalCompositeOperation: 'source-over',
        shadowBlur: 0,
        shadowColor: 'transparent',
        opacityMultiplier: 0.7,
        widthMultiplier: 3,
      };

    case 'highlighter':
      return {
        lineCap: 'butt',
        lineJoin: 'bevel',
        tension: 0.3,
        globalCompositeOperation: 'multiply',
        shadowBlur: 0,
        shadowColor: 'transparent',
        opacityMultiplier: 0.35,
        widthMultiplier: 5,
      };

    case 'brush':
      return {
        lineCap: 'round',
        lineJoin: 'round',
        tension: 0.7,
        globalCompositeOperation: 'source-over',
        shadowBlur: 3,
        shadowColor: 'rgba(0,0,0,0.1)',
        opacityMultiplier: 0.9,
        widthMultiplier: 2,
      };

    case 'eraser':
      return {
        lineCap: 'round',
        lineJoin: 'round',
        tension: 0.5,
        globalCompositeOperation: 'destination-out',
        shadowBlur: 0,
        shadowColor: 'transparent',
        opacityMultiplier: 1,
        widthMultiplier: 2,
      };
  }
}

/**
 * Simulate pen pressure based on drawing speed.
 * Faster movement = thinner stroke (less pressure), slower = thicker.
 */
export function calculatePressureWidth(
  points: StrokePoint[],
  baseSize: number
): number[] {
  if (points.length < 2) return [baseSize];

  const widths: number[] = [baseSize]; // First point at base width

  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    // Map speed to pressure: faster = thinner, slower = thicker
    // Clamp between 0.3x and 1.5x base size
    const speed = Math.min(distance, 50); // Cap speed influence
    const pressureFactor = 1.5 - (speed / 50) * 1.2;
    const width = baseSize * Math.max(0.3, Math.min(pressureFactor, 1.5));

    // Smooth with previous width to prevent jitter
    const prevWidth = widths[i - 1];
    const smoothed = prevWidth * 0.6 + width * 0.4;
    widths.push(smoothed);
  }

  return widths;
}

/**
 * Simplify a stroke's point array using the Douglas-Peucker algorithm.
 * Reduces point count for performance while preserving shape.
 */
export function simplifyPoints(
  points: StrokePoint[],
  tolerance: number = 1.5
): StrokePoint[] {
  if (points.length <= 2) return points;

  // Find the point with the maximum distance from the line
  const first = points[0];
  const last = points[points.length - 1];
  let maxDist = 0;
  let maxIdx = 0;

  for (let i = 1; i < points.length - 1; i++) {
    const dist = perpendicularDistance(points[i], first, last);
    if (dist > maxDist) {
      maxDist = dist;
      maxIdx = i;
    }
  }

  // If max distance exceeds tolerance, recursively simplify
  if (maxDist > tolerance) {
    const left = simplifyPoints(points.slice(0, maxIdx + 1), tolerance);
    const right = simplifyPoints(points.slice(maxIdx), tolerance);
    return [...left.slice(0, -1), ...right];
  } else {
    return [first, last];
  }
}

/** Perpendicular distance from a point to a line defined by two points */
function perpendicularDistance(
  point: StrokePoint,
  lineStart: StrokePoint,
  lineEnd: StrokePoint
): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const lengthSq = dx * dx + dy * dy;

  if (lengthSq === 0) {
    const ex = point.x - lineStart.x;
    const ey = point.y - lineStart.y;
    return Math.sqrt(ex * ex + ey * ey);
  }

  const t = Math.max(0, Math.min(1,
    ((point.x - lineStart.x) * dx + (point.y - lineStart.y) * dy) / lengthSq
  ));

  const projX = lineStart.x + t * dx;
  const projY = lineStart.y + t * dy;
  const ex = point.x - projX;
  const ey = point.y - projY;

  return Math.sqrt(ex * ex + ey * ey);
}

/**
 * Flatten StrokePoint[] to a flat number[] for Konva Line.points
 */
export function flattenPoints(points: StrokePoint[]): number[] {
  const result: number[] = [];
  for (const p of points) {
    result.push(p.x, p.y);
  }
  return result;
}

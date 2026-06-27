'use client';

// ============================================================================
// Polaroid Frame — Our Infinite Notebook
// ============================================================================
// Full Polaroid Memory Experience:
// 1. Blank frame drops onto canvas with rotation and bounce
// 2. Image "develops" — fading in from sepia to full color
// 3. Gentle physics-based settling at a natural angle
// 4. Handwritten timestamp appears beneath
// ============================================================================

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Group, Rect, Image as KonvaImage, Text } from 'react-konva';
import Konva from 'konva';
import { useCanvasStore } from '@/store/canvasStore';
import type { PolaroidElement } from '@/types';
import { broadcastElementChange } from '@/lib/realtimeSync';

interface Props {
  element: PolaroidElement;
  isSelected: boolean;
  onSelect: (e?: any) => void;
}

// Polaroid proportions (classic Polaroid 600 ratio)
const BORDER = 14;
const BOTTOM_BORDER = 48;

export default function PolaroidFrame({ element, isSelected, onSelect }: Props) {
  const updateElement = useCanvasStore((s) => s.updateElement);
  const bringToFront = useCanvasStore((s) => s.bringToFront);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [developProgress, setDevelopProgress] = useState(element.isDeveloping ? 0 : 1);
  const groupRef = useRef<Konva.Group>(null);
  const shadowRef = useRef<Konva.Rect>(null);
  const lastDragBroadcastTime = useRef<number>(0);

  // Load image
  useEffect(() => {
    const img = new window.Image();
    if (element.imageUrl && element.imageUrl.startsWith('http')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => setImage(img);
    img.src = element.imageUrl;
  }, [element.imageUrl]);

  // Development animation: fade in over ~2.5 seconds
  useEffect(() => {
    if (!element.isDeveloping) return;

    let start: number | null = null;
    const duration = 2500;

    const animate = (timestamp: number) => {
      if (!start) start = timestamp;
      const elapsed = timestamp - start;
      const progress = Math.min(elapsed / duration, 1);

      // Ease out curve for natural development look
      const eased = 1 - Math.pow(1 - progress, 3);
      setDevelopProgress(eased);

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        // Mark development complete
        updateElement(element.id, { isDeveloping: false } as Partial<PolaroidElement>);
      }
    };

    requestAnimationFrame(animate);
  }, [element.isDeveloping, element.id, updateElement]);

  const handleDragStart = useCallback(() => {
    bringToFront(element.id);
    onSelect();

    const node = groupRef.current;
    if (node) {
      node.to({
        scaleX: element.scaleX * 1.08,
        scaleY: element.scaleY * 1.08,
        rotation: element.rotation + 3,
        duration: 0.15,
        easing: Konva.Easings.BackEaseOut,
      });
    }

    const shadow = shadowRef.current;
    if (shadow) {
      shadow.to({
        x: 8,
        y: 12,
        fill: 'rgba(0, 0, 0, 0.08)',
        duration: 0.15,
      });
    }
  }, [element.id, element.scaleX, element.scaleY, element.rotation, bringToFront, onSelect]);

  // Handle drag move — broadcast to partner in real-time
  const handleDragMove = useCallback((e: Konva.KonvaEventObject<DragEvent>) => {
    const node = groupRef.current;
    if (!node) return;
    const now = Date.now();
    if (now - lastDragBroadcastTime.current > 65) { // ~15fps
      lastDragBroadcastTime.current = now;
      broadcastElementChange('UPDATE', {
        id: element.id,
        x: node.x(),
        y: node.y(),
        updatedAt: new Date().toISOString(),
      });
    }
  }, [element.id]);

  const handleDragEnd = useCallback(
    (e: Konva.KonvaEventObject<DragEvent>) => {
      const node = groupRef.current;
      const shadow = shadowRef.current;

      let animCount = 0;
      const checkFinish = () => {
        animCount++;
        if (animCount >= (shadow ? 2 : 1)) {
          updateElement(element.id, {
            x: node ? node.x() : e.target.x(),
            y: node ? node.y() : e.target.y(),
          });
        }
      };

      if (node) {
        node.to({
          scaleX: element.scaleX,
          scaleY: element.scaleY,
          rotation: element.rotation,
          duration: 0.25,
          easing: Konva.Easings.ElasticEaseOut,
          onFinish: checkFinish,
        });
      } else {
        checkFinish();
      }

      if (shadow) {
        shadow.to({
          x: 3,
          y: 4,
          fill: 'rgba(0, 0, 0, 0.15)',
          duration: 0.25,
          easing: Konva.Easings.ElasticEaseOut,
          onFinish: checkFinish,
        });
      }
    },
    [element.id, element.scaleX, element.scaleY, element.rotation, updateElement]
  );

  const handleTransformEnd = useCallback(() => {
    const node = groupRef.current;
    if (!node) return;
    updateElement(element.id, {
      x: node.x(),
      y: node.y(),
      rotation: node.rotation(),
      scaleX: node.scaleX(),
      scaleY: node.scaleY(),
    });
  }, [element.id, updateElement]);

  // Total frame dimensions
  const frameWidth = element.width + BORDER * 2;
  const frameHeight = element.height + BORDER + BOTTOM_BORDER;

  // Format timestamp in handwritten style
  const formatTimestamp = (ts: string) => {
    try {
      const date = new Date(ts);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return '';
    }
  };

  return (
    <Group
      ref={groupRef}
      id={element.id}
      x={element.x}
      y={element.y}
      rotation={element.rotation}
      scaleX={element.scaleX}
      scaleY={element.scaleY}
      draggable
      onClick={onSelect}
      onTap={onSelect}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
      onTransformEnd={handleTransformEnd}
    >
      {/* Polaroid shadow */}
      <Rect
        ref={shadowRef}
        x={3}
        y={4}
        width={frameWidth}
        height={frameHeight}
        fill="rgba(0, 0, 0, 0.15)"
        cornerRadius={2}
        listening={false}
      />

      {/* White Polaroid frame */}
      <Rect
        width={frameWidth}
        height={frameHeight}
        fill="#faf8f2"
        cornerRadius={2}
        stroke="rgba(200, 190, 175, 0.3)"
        strokeWidth={0.5}
      />

      {/* Photo area */}
      {image && (
        <KonvaImage
          image={image}
          x={BORDER}
          y={BORDER}
          width={element.width}
          height={element.height}
          opacity={developProgress}
          listening={false}
        />
      )}

      {/* Sepia overlay during development */}
      {developProgress < 1 && (
        <Rect
          x={BORDER}
          y={BORDER}
          width={element.width}
          height={element.height}
          fill={`rgba(200, 180, 140, ${0.5 * (1 - developProgress)})`}
          listening={false}
        />
      )}

      {/* Handwritten timestamp */}
      <Text
        x={BORDER}
        y={element.height + BORDER + 8}
        width={element.width}
        text={element.caption || formatTimestamp(element.timestamp)}
        fontSize={13}
        fontFamily="'Caveat', cursive"
        fill="#5c4a35"
        align="center"
        listening={false}
      />
    </Group>
  );
}

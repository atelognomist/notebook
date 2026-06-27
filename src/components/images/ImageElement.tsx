'use client';

// ============================================================================
// Image Element — Our Infinite Notebook
// ============================================================================
// Draggable, resizable, rotatable image nodes on the canvas.
// ============================================================================

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Image as KonvaImage } from 'react-konva';
import Konva from 'konva';
import { useCanvasStore } from '@/store/canvasStore';
import type { ImageElement as ImageElementType } from '@/types';
import { broadcastElementChange } from '@/lib/realtimeSync';

interface Props {
  element: ImageElementType;
  isSelected: boolean;
  onSelect: (e?: any) => void;
}

export default function CanvasImageElement({ element, isSelected, onSelect }: Props) {
  const updateElement = useCanvasStore((s) => s.updateElement);
  const bringToFront = useCanvasStore((s) => s.bringToFront);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const nodeRef = useRef<Konva.Image>(null);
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

  const handleDragStart = useCallback(() => {
    bringToFront(element.id);
    onSelect();
    const node = nodeRef.current;
    if (node) {
      node.to({
        scaleX: element.scaleX * 1.08,
        scaleY: element.scaleY * 1.08,
        shadowBlur: 20,
        shadowOffsetX: 8,
        shadowOffsetY: 12,
        rotation: element.rotation + 3,
        duration: 0.15,
        easing: Konva.Easings.BackEaseOut,
      });
    }
  }, [element.id, element.scaleX, element.scaleY, element.rotation, bringToFront, onSelect]);

  // Handle drag move — broadcast to partner in real-time
  const handleDragMove = useCallback((e: Konva.KonvaEventObject<DragEvent>) => {
    const node = nodeRef.current;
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
      const node = nodeRef.current;
      if (node) {
        // Update store position immediately to prevent lag and sliding issues
        updateElement(element.id, {
          x: node.x(),
          y: node.y(),
        });

        // Run cosmetic landing transition separately
        node.to({
          scaleX: element.scaleX,
          scaleY: element.scaleY,
          shadowBlur: 8,
          shadowOffsetX: 0,
          shadowOffsetY: 4,
          rotation: element.rotation,
          duration: 0.25,
          easing: Konva.Easings.ElasticEaseOut,
        });
      } else {
        updateElement(element.id, {
          x: e.target.x(),
          y: e.target.y(),
        });
      }
    },
    [element.id, element.scaleX, element.scaleY, element.rotation, updateElement]
  );

  const handleTransformEnd = useCallback(() => {
    const node = nodeRef.current;
    if (!node) return;
    updateElement(element.id, {
      x: node.x(),
      y: node.y(),
      rotation: node.rotation(),
      scaleX: node.scaleX(),
      scaleY: node.scaleY(),
    });
  }, [element.id, updateElement]);

  if (!image) return null;

  return (
    <KonvaImage
      ref={nodeRef}
      id={element.id}
      image={image}
      x={element.x}
      y={element.y}
      width={element.width}
      height={element.height}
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
      shadowColor="rgba(0, 0, 0, 0.2)"
      shadowBlur={8}
      shadowOffsetY={4}
      cornerRadius={2}
    />
  );
}

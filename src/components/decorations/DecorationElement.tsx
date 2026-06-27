'use client';

// ============================================================================
// Decoration Element — Our Infinite Notebook
// ============================================================================
// Renders SVG-based decorative elements (washi tape, clips, stickers, etc.)
// on the Konva canvas. Supports drag, resize, rotate, and flip.
// ============================================================================

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Image as KonvaImage } from 'react-konva';
import Konva from 'konva';
import { useCanvasStore } from '@/store/canvasStore';
import type { DecorationElement as DecorationElementType } from '@/types';
import { broadcastElementChange } from '@/lib/realtimeSync';

interface Props {
  element: DecorationElementType;
  isSelected: boolean;
  onSelect: (e?: any) => void;
}

export default function DecorationElement({ element, isSelected, onSelect }: Props) {
  const updateElement = useCanvasStore((s) => s.updateElement);
  const bringToFront = useCanvasStore((s) => s.bringToFront);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const nodeRef = useRef<Konva.Image>(null);
  const lastDragBroadcastTime = useRef<number>(0);

  // Convert SVG string to Image or load direct image URL
  useEffect(() => {
    if (element.svgContent.startsWith('<svg')) {
      const svgBlob = new Blob([element.svgContent], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(svgBlob);
      const img = new window.Image();
      img.onload = () => {
        setImage(img);
        URL.revokeObjectURL(url);
      };
      img.src = url;
    } else {
      const img = new window.Image();
      if (element.svgContent && element.svgContent.startsWith('http')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        setImage(img);
      };
      img.src = element.svgContent;
    }
  }, [element.svgContent]);

  const handleDragStart = useCallback(() => {
    bringToFront(element.id);
    onSelect();
    const node = nodeRef.current;
    if (node) {
      const flipXSign = element.flipX ? -1 : 1;
      const flipYSign = element.flipY ? -1 : 1;
      node.to({
        scaleX: element.scaleX * 1.06 * flipXSign,
        scaleY: element.scaleY * 1.06 * flipYSign,
        shadowBlur: 12,
        shadowOffsetX: 4,
        shadowOffsetY: 6,
        rotation: element.rotation + 3,
        duration: 0.15,
        easing: Konva.Easings.BackEaseOut,
      });
    }
  }, [element.id, element.scaleX, element.scaleY, element.rotation, element.flipX, element.flipY, bringToFront, onSelect]);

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
        const flipXSign = element.flipX ? -1 : 1;
        const flipYSign = element.flipY ? -1 : 1;

        // Update store position immediately to prevent lag and sliding issues
        updateElement(element.id, {
          x: node.x(),
          y: node.y(),
        });

        // Run cosmetic landing transition separately
        node.to({
          scaleX: element.scaleX * flipXSign,
          scaleY: element.scaleY * flipYSign,
          shadowBlur: 3,
          shadowOffsetX: 0,
          shadowOffsetY: 1,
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
    [element.id, element.scaleX, element.scaleY, element.rotation, element.flipX, element.flipY, updateElement]
  );

  const handleTransformEnd = useCallback(() => {
    const node = nodeRef.current;
    if (!node) return;
    updateElement(element.id, {
      x: node.x(),
      y: node.y(),
      rotation: node.rotation(),
      scaleX: node.scaleX() * (element.flipX ? -1 : 1),
      scaleY: node.scaleY() * (element.flipY ? -1 : 1),
    });
  }, [element.id, element.flipX, element.flipY, updateElement]);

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
      scaleX={element.scaleX * (element.flipX ? -1 : 1)}
      scaleY={element.scaleY * (element.flipY ? -1 : 1)}
      draggable
      onClick={onSelect}
      onTap={onSelect}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
      onTransformEnd={handleTransformEnd}
      shadowColor="rgba(0, 0, 0, 0.15)"
      shadowBlur={3}
      shadowOffsetY={1}
    />
  );
}

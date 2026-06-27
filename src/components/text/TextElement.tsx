'use client';

// ============================================================================
// Text Element — Our Infinite Notebook
// ============================================================================
// Editable text nodes on the canvas with handwriting fonts.
// Double-click to edit, drag/resize/rotate via Transformer.
// ============================================================================

import React, { useRef, useCallback, useEffect, useState } from 'react';
import { Text, Group } from 'react-konva';
import Konva from 'konva';
import { useCanvasStore } from '@/store/canvasStore';
import type { TextElement as TextElementType } from '@/types';

interface Props {
  element: TextElementType;
  isSelected: boolean;
  onSelect: (e?: any) => void;
}

export default function CanvasTextElement({ element, isSelected, onSelect }: Props) {
  const updateElement = useCanvasStore((s) => s.updateElement);
  const textRef = useRef<Konva.Text>(null);
  const [isEditing, setIsEditing] = useState(false);
  const autoEditTriggered = useRef(false);

  // Handle double-click to edit text
  const handleDblClick = useCallback(() => {
    const textNode = textRef.current;
    if (!textNode) return;

    setIsEditing(true);

    // Get the absolute position and create a textarea overlay
    const stage = textNode.getStage();
    if (!stage) return;
    const container = stage.container();
    const textPosition = textNode.getAbsolutePosition();
    const stageBox = container.getBoundingClientRect();

    const cameraState = useCanvasStore.getState().camera;
    const currentScale = cameraState.scale;

    const textarea = document.createElement('textarea');
    const targetParent = container.parentElement || document.body;
    targetParent.appendChild(textarea);

    // Clear placeholder text initially
    textarea.value = element.text === 'Write something...' ? '' : element.text;
    textarea.style.position = 'absolute';
    textarea.style.top = `${stageBox.top + textPosition.y}px`;
    textarea.style.left = `${stageBox.left + textPosition.x}px`;
    textarea.style.width = `${element.width * element.scaleX * currentScale}px`;
    textarea.style.minHeight = `${element.height * element.scaleY * currentScale}px`;
    textarea.style.fontSize = `${element.fontSize * element.scaleX * currentScale}px`;
    textarea.style.fontFamily = element.fontFamily;
    textarea.style.color = element.color;
    textarea.style.border = '2px dashed #c9783a';
    textarea.style.borderRadius = '4px';
    textarea.style.padding = '8px';
    textarea.style.background = 'rgba(249, 243, 232, 0.9)';
    textarea.style.outline = 'none';
    textarea.style.resize = 'none';
    textarea.style.overflow = 'hidden';
    textarea.style.lineHeight = '1.5';
    textarea.style.textAlign = element.align || 'left';
    if (element.fontStyle) {
      if (element.fontStyle.includes('bold')) textarea.style.fontWeight = 'bold';
      if (element.fontStyle.includes('italic')) textarea.style.fontStyle = 'italic';
    }
    textarea.style.zIndex = '1000';

    textarea.focus();

    // Auto-grow height on input
    const autoGrow = () => {
      textarea.style.height = 'auto';
      textarea.style.height = `${textarea.scrollHeight}px`;
    };
    textarea.addEventListener('input', autoGrow);
    autoGrow();

    const handleBlur = () => {
      const val = textarea.value.trim();
      updateElement(element.id, { text: val === '' ? 'Write something...' : val });
      textarea.remove();
      setIsEditing(false);
    };

    textarea.addEventListener('blur', handleBlur);
    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        textarea.blur();
      }
    });
  }, [element, updateElement]);

  // Auto-edit on creation if it's selected and has the default placeholder
  useEffect(() => {
    if (isSelected && element.text === 'Write something...' && !isEditing && !autoEditTriggered.current) {
      autoEditTriggered.current = true;
      const timer = setTimeout(() => {
        handleDblClick();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isSelected, element.text, isEditing, handleDblClick]);

  // Reset autoEditTriggered when deselected
  useEffect(() => {
    if (!isSelected) {
      autoEditTriggered.current = false;
    }
  }, [isSelected]);

  const bringToFront = useCanvasStore((s) => s.bringToFront);
  const lastDragBroadcastTime = useRef<number>(0);

  // Handle drag start
  const handleDragStart = useCallback(() => {
    bringToFront(element.id);
    onSelect();
    const node = textRef.current;
    if (node) {
      node.to({
        scaleX: element.scaleX * 1.05,
        scaleY: element.scaleY * 1.05,
        shadowBlur: 8,
        shadowOffsetX: 3,
        shadowOffsetY: 5,
        rotation: element.rotation + 2,
        duration: 0.15,
        easing: Konva.Easings.BackEaseOut,
      });
    }
  }, [element.id, element.scaleX, element.scaleY, element.rotation, bringToFront, onSelect]);

  // Handle drag move — broadcast to partner in real-time
  const handleDragMove = useCallback((e: Konva.KonvaEventObject<DragEvent>) => {
    const node = textRef.current;
    if (!node) return;
    const now = Date.now();
    if (now - lastDragBroadcastTime.current > 45) { // ~22fps
      lastDragBroadcastTime.current = now;
      const { broadcastElementChange } = require('@/lib/realtimeSync');
      broadcastElementChange('UPDATE', {
        id: element.id,
        x: node.x(),
        y: node.y(),
        updatedAt: new Date().toISOString(),
      });
    }
  }, [element.id]);

  // Handle drag end — update position
  const handleDragEnd = useCallback(
    (e: Konva.KonvaEventObject<DragEvent>) => {
      const node = textRef.current;
      if (node) {
        node.to({
          scaleX: element.scaleX,
          scaleY: element.scaleY,
          shadowBlur: 1,
          shadowOffsetX: 0,
          shadowOffsetY: 1,
          rotation: element.rotation,
          duration: 0.2,
          easing: Konva.Easings.ElasticEaseOut,
          onFinish: () => {
            updateElement(element.id, {
              x: node.x(),
              y: node.y(),
            });
          },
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

  // Handle transform end — update scale and rotation
  const handleTransformEnd = useCallback(() => {
    const node = textRef.current;
    if (!node) return;
    updateElement(element.id, {
      x: node.x(),
      y: node.y(),
      rotation: node.rotation(),
      scaleX: node.scaleX(),
      scaleY: node.scaleY(),
    });
  }, [element.id, updateElement]);

  return (
    <Text
      ref={textRef}
      id={element.id}
      name={isEditing ? 'editing' : ''}
      x={element.x}
      y={element.y}
      text={element.text}
      fontSize={element.fontSize}
      fontFamily={element.fontFamily}
      fill={element.color}
      opacity={isEditing ? 0 : element.opacity}
      width={element.width}
      rotation={element.rotation}
      scaleX={element.scaleX}
      scaleY={element.scaleY}
      align={element.align || 'left'}
      fontStyle={element.fontStyle || 'normal'}
      draggable={!isEditing}
      listening={!isEditing}
      onClick={onSelect}
      onTap={onSelect}
      onDblClick={handleDblClick}
      onDblTap={handleDblClick}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
      onTransformEnd={handleTransformEnd}
      // Warm text styling to blend with paper
      shadowColor="rgba(44, 31, 20, 0.08)"
      shadowBlur={1}
      shadowOffsetY={1}
    />
  );
}

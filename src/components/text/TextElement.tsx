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
import { broadcastElementChange } from '@/lib/realtimeSync';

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

    // Get the absolute position and create a fixed textarea overlay
    const stage = textNode.getStage();
    if (!stage) return;
    const container = stage.container();
    const textPosition = textNode.getAbsolutePosition();
    const stageBox = container.getBoundingClientRect();

    const cameraState = useCanvasStore.getState().camera;
    const currentScale = cameraState.scale;

    const textarea = document.createElement('textarea');
    textareaRef.current = textarea;
    document.body.appendChild(textarea);

    // Clear placeholder text initially
    textarea.value = element.text === 'Write something...' ? '' : element.text;
    textarea.style.position = 'fixed';
    textarea.style.top = `${stageBox.top + textPosition.y}px`;
    textarea.style.left = `${stageBox.left + textPosition.x}px`;
    
    // Scale and size elements exactly
    const targetWidth = element.width > 0 ? element.width : textNode.width();
    textarea.style.width = `${targetWidth * element.scaleX * currentScale}px`;
    textarea.style.minHeight = `${Math.max(40, element.height * element.scaleY * currentScale)}px`;
    textarea.style.maxHeight = '65vh';
    textarea.style.whiteSpace = 'pre';
    textarea.style.fontSize = `${element.fontSize * element.scaleX * currentScale}px`;
    textarea.style.fontFamily = element.fontFamily;
    textarea.style.color = element.color;
    
    // Seamless inline editing style: borderless, transparent, no layout offsets
    textarea.style.border = 'none';
    textarea.style.outline = 'none';
    textarea.style.padding = '0px';
    textarea.style.margin = '0px';
    textarea.style.background = 'transparent';
    textarea.style.boxShadow = 'none';
    textarea.style.resize = 'none';
    textarea.style.overflowY = 'auto';
    textarea.style.boxSizing = 'border-box';
    textarea.style.lineHeight = '1.2';
    textarea.style.textAlign = element.align || 'left';
    
    if (element.rotation) {
      textarea.style.transformOrigin = 'top left';
      textarea.style.transform = `rotate(${element.rotation}deg)`;
    }
    if (element.fontStyle) {
      if (element.fontStyle.includes('bold')) textarea.style.fontWeight = 'bold';
      if (element.fontStyle.includes('italic')) textarea.style.fontStyle = 'italic';
    }
    textarea.style.zIndex = '1000';

    textarea.focus();

    // Auto-grow height on input up to maxHeight
    const autoGrow = () => {
      textarea.style.height = 'auto';
      const maxHeightPx = window.innerHeight * 0.65;
      const targetHeight = Math.min(textarea.scrollHeight, maxHeightPx);
      textarea.style.height = `${targetHeight}px`;
    };
    textarea.addEventListener('input', autoGrow);
    autoGrow();

    const handleBlur = () => {
      const val = textarea.value.trim();
      const newText = val === '' ? 'Write something...' : val;

      let measuredWidth = element.width;
      let measuredHeight = element.height;
      if (textNode) {
        textNode.text(newText);
        measuredWidth = Math.max(20, textNode.width());
        measuredHeight = Math.max(30, textNode.height());
      }

      updateElement(element.id, {
        text: newText,
        width: measuredWidth,
        height: measuredHeight,
      });
      
      textarea.remove();
      textareaRef.current = null;
      setIsEditing(false);
    };

    textarea.addEventListener('blur', handleBlur);
    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        textarea.blur();
      }
    });
  }, [element, updateElement]);

  // Keep a reference to the active textarea to ensure it's cleaned up on unmount
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Cleanup textarea if component unmounts while editing
  useEffect(() => {
    return () => {
      if (textareaRef.current) {
        textareaRef.current.remove();
      }
    };
  }, []);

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

  // Synchronize actual rendered text dimensions with element in store & spatial index
  useEffect(() => {
    const textNode = textRef.current;
    if (textNode && !isEditing) {
      const actualWidth = Math.max(20, textNode.width());
      const actualHeight = Math.max(30, textNode.height());
      const widthDiff = Math.abs(actualWidth - element.width);
      const heightDiff = Math.abs(actualHeight - element.height);
      if (widthDiff > 4 || heightDiff > 4) {
        updateElement(element.id, { width: actualWidth, height: actualHeight });
      }
    }
  }, [element.id, element.text, element.fontSize, element.fontFamily, element.width, element.height, isEditing, updateElement]);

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

  // Handle drag end — update position immediately
  const handleDragEnd = useCallback(
    (e: Konva.KonvaEventObject<DragEvent>) => {
      const node = textRef.current;
      if (node) {
        // Update store instantly to resolve sliding/lag problems
        updateElement(element.id, {
          x: node.x(),
          y: node.y(),
        });
        
        // Run cosmetic landing animation separately
        node.to({
          scaleX: element.scaleX,
          scaleY: element.scaleY,
          shadowBlur: 1,
          shadowOffsetX: 0,
          shadowOffsetY: 1,
          rotation: element.rotation,
          duration: 0.2,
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
      width={element.width > 0 ? element.width : undefined}
      rotation={element.rotation}
      scaleX={element.scaleX}
      scaleY={element.scaleY}
      align={element.align || 'left'}
      fontStyle={element.fontStyle || 'normal'}
      lineHeight={1.2}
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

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

    // Get the absolute position and create a fixed contenteditable editor
    const stage = textNode.getStage();
    if (!stage) return;
    const container = stage.container();
    const textPosition = textNode.getAbsolutePosition();
    const stageBox = container.getBoundingClientRect();

    const cameraState = useCanvasStore.getState().camera;
    const currentScale = cameraState.scale;

    const editor = document.createElement('div');
    editorRef.current = editor;
    editor.contentEditable = 'true';
    document.body.appendChild(editor);

    // Clear placeholder text initially
    editor.innerText = element.text === 'Write something...' ? '' : element.text;
    editor.style.position = 'fixed';
    editor.style.top = `${stageBox.top + textPosition.y}px`;
    editor.style.left = `${stageBox.left + textPosition.x}px`;
    
    // Scale and size elements dynamically — behaves like Instagram Stories text entry (no auto-wrap, grows infinitely)
    editor.style.width = 'auto';
    editor.style.minWidth = '150px';
    editor.style.maxWidth = 'none'; // Grows infinitely horizontally
    editor.style.minHeight = `${Math.max(40, element.height * element.scaleY * currentScale)}px`;
    editor.style.maxHeight = '70vh';
    editor.style.display = 'inline-block';
    
    // Exact typography match
    editor.style.fontSize = `${element.fontSize * element.scaleX * currentScale}px`;
    editor.style.fontFamily = element.fontFamily;
    editor.style.color = element.color;
    editor.style.caretColor = element.color; // Cursor matches ink color
    
    // Inline typography alignment
    editor.style.border = 'none';
    editor.style.outline = 'none';
    editor.style.padding = '0px';
    editor.style.margin = '0px';
    editor.style.background = 'transparent';
    editor.style.boxShadow = 'none';
    editor.style.resize = 'none';
    editor.style.overflowY = 'auto';
    editor.style.boxSizing = 'border-box';
    editor.style.lineHeight = '1.2';
    editor.style.textAlign = element.align || 'left';
    editor.style.whiteSpace = 'pre'; // Only break to new line on Enter!
    editor.style.wordBreak = 'keep-all';
    
    if (element.rotation) {
      editor.style.transformOrigin = 'top left';
      editor.style.transform = `rotate(${element.rotation}deg)`;
    }
    if (element.fontStyle) {
      if (element.fontStyle.includes('bold')) editor.style.fontWeight = 'bold';
      if (element.fontStyle.includes('italic')) editor.style.fontStyle = 'italic';
    }
    editor.style.zIndex = '1000';

    editor.focus();

    // Position cursor at the end of the text
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    const selection = window.getSelection();
    if (selection) {
      selection.removeAllRanges();
      selection.addRange(range);
    }

    const handleBlur = () => {
      const val = editor.innerText.trim();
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
      
      editor.remove();
      editorRef.current = null;
      setIsEditing(false);
    };

    editor.addEventListener('blur', handleBlur);
    editor.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        editor.blur();
      }
    });
  }, [element, updateElement]);

  // Keep a reference to the active editor to ensure it's cleaned up on unmount
  const editorRef = useRef<HTMLDivElement | null>(null);

  // Cleanup editor if component unmounts while editing
  useEffect(() => {
    return () => {
      if (editorRef.current) {
        editorRef.current.remove();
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
      width={undefined} // Always undefined so Konva never auto-wraps!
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

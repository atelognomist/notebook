'use client';

// ============================================================================
// Elements Layer — Our Infinite Notebook
// ============================================================================
// Renders all placed canvas elements (text, images, polaroids, decorations).
// Handles selection via Konva Transformer.
// ============================================================================

import React, { useRef, useEffect } from 'react';
import { Layer, Transformer } from 'react-konva';
import type Konva from 'konva';
import { useShallow } from 'zustand/react/shallow';
import { useCanvasStore } from '@/store/canvasStore';
import { useDrawingStore } from '@/store/drawingStore';
import { useAuthStore } from '@/store/authStore';
import CanvasTextElement from '@/components/text/TextElement';
import CanvasImageElement from '@/components/images/ImageElement';
import PolaroidFrame from '@/components/images/PolaroidFrame';
import DecorationElement from '@/components/decorations/DecorationElement';

export default function ElementsLayer() {
  const elements = useCanvasStore(useShallow((s) => s.getVisibleElements()));
  const selectedElementId = useCanvasStore((s) => s.selectedElementId);
  const selectedElementIds = useCanvasStore((s) => s.selectedElementIds);
  const setSelectedElement = useCanvasStore((s) => s.setSelectedElement);
  const setSelectedElements = useCanvasStore((s) => s.setSelectedElements);
  const toggleSelectedElement = useCanvasStore((s) => s.toggleSelectedElement);
  const updateElements = useCanvasStore((s) => s.updateElements);
  const activeTool = useDrawingStore((s) => s.activeTool);

  const transformerRef = useRef<Konva.Transformer>(null);
  const layerRef = useRef<Konva.Layer>(null);

  // Store starting positions of dragging group
  const dragStartPositions = useRef<Record<string, { x: number; y: number }>>({});
  const isDraggingGroup = useRef(false);
  const lastDragBroadcastTime = useRef<number>(0);

  // Attach transformer to selected nodes
  useEffect(() => {
    const transformer = transformerRef.current;
    const layer = layerRef.current;
    if (!transformer || !layer) return;

    if (selectedElementIds.length > 0) {
      const nodes: Konva.Node[] = [];
      selectedElementIds.forEach((id) => {
        const node = layer.findOne(`#${id}`);
        if (node && node.name() !== 'editing') {
          nodes.push(node);
        }
      });
      transformer.nodes(nodes);
      transformer.getLayer()?.batchDraw();
    } else {
      transformer.nodes([]);
      transformer.getLayer()?.batchDraw();
    }
  }); // Run on every render to stay in sync with editing state

  // Handle multi-drag and transform broadcasting at layer level
  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;

    const handleDragStart = (e: Konva.KonvaEventObject<DragEvent>) => {
      if (activeTool !== 'select') return;
      const targetId = e.target.id();
      if (!targetId) return;

      // If dragged element is not already selected, select it
      const state = useCanvasStore.getState();
      const currentSelectedIds = state.selectedElementIds;
      if (!currentSelectedIds.includes(targetId)) {
        const isShift = e.evt && (e.evt as any).shiftKey;
        if (isShift) {
          toggleSelectedElement(targetId);
        } else {
          setSelectedElements([targetId]);
        }
      }

      // Record starting coordinates of all selected elements
      const finalSelectedIds = useCanvasStore.getState().selectedElementIds;
      dragStartPositions.current = {};
      
      finalSelectedIds.forEach((id) => {
        const node = layer.findOne(`#${id}`);
        if (node) {
          dragStartPositions.current[id] = {
            x: node.x(),
            y: node.y(),
          };
        }
      });
      
      isDraggingGroup.current = finalSelectedIds.length > 1;
    };

    const handleDragMove = (e: Konva.KonvaEventObject<DragEvent>) => {
      if (!isDraggingGroup.current) return;
      const targetId = e.target.id();
      if (!targetId || !dragStartPositions.current[targetId]) return;

      const startPos = dragStartPositions.current[targetId];
      const dx = e.target.x() - startPos.x;
      const dy = e.target.y() - startPos.y;

      // Translate all other selected nodes on screen visually
      selectedElementIds.forEach((id) => {
        if (id === targetId) return;
        const node = layer.findOne(`#${id}`);
        const nodeStart = dragStartPositions.current[id];
        if (node && nodeStart) {
          node.x(nodeStart.x + dx);
          node.y(nodeStart.y + dy);
        }
      });

      layer.batchDraw();

      // Realtime Group Drag Broadcast (Throttled to ~15fps)
      const now = Date.now();
      if (now - lastDragBroadcastTime.current > 65) {
        lastDragBroadcastTime.current = now;
        const { broadcastElementChange } = require('@/lib/realtimeSync');
        selectedElementIds.forEach((id) => {
          const node = layer.findOne(`#${id}`);
          if (node) {
            broadcastElementChange('UPDATE', {
              id,
              x: node.x(),
              y: node.y(),
              updatedAt: new Date().toISOString(),
            });
          }
        });
      }
    };

    const handleDragEnd = (e: Konva.KonvaEventObject<DragEvent>) => {
      const targetId = e.target.id();
      if (!targetId) return;

      if (isDraggingGroup.current) {
        const startPos = dragStartPositions.current[targetId];
        if (!startPos) return;
        
        const dx = e.target.x() - startPos.x;
        const dy = e.target.y() - startPos.y;

        const updatesMap: Record<string, { x: number; y: number }> = {};
        selectedElementIds.forEach((id) => {
          const node = layer.findOne(`#${id}`);
          if (node) {
            updatesMap[id] = {
              x: node.x(),
              y: node.y(),
            };
          }
        });

        const userName = useAuthStore.getState().displayName || 'Someone';
        updateElements(updatesMap, `${userName} moved ${selectedElementIds.length} items`);
      }

      isDraggingGroup.current = false;
      dragStartPositions.current = {};
    };

    const handleTransform = (e: Konva.KonvaEventObject<any>) => {
      const target = e.target;
      const id = target.id();
      if (!id) return;

      const now = Date.now();
      if (now - lastDragBroadcastTime.current > 65) {
        lastDragBroadcastTime.current = now;
        const { broadcastElementChange } = require('@/lib/realtimeSync');
        broadcastElementChange('UPDATE', {
          id,
          x: target.x(),
          y: target.y(),
          scaleX: target.scaleX(),
          scaleY: target.scaleY(),
          rotation: target.rotation(),
          updatedAt: new Date().toISOString(),
        });
      }
    };

    layer.on('dragstart', handleDragStart);
    layer.on('dragmove', handleDragMove);
    layer.on('dragend', handleDragEnd);
    layer.on('transform', handleTransform);

    return () => {
      layer.off('dragstart', handleDragStart);
      layer.off('dragmove', handleDragMove);
      layer.off('dragend', handleDragEnd);
      layer.off('transform', handleTransform);
    };
  }, [selectedElementIds, activeTool, setSelectedElements, toggleSelectedElement, updateElements]);

  // Handle multi-transform end
  const handleTransformEnd = () => {
    const transformer = transformerRef.current;
    if (!transformer) return;

    const nodes = transformer.nodes();
    if (nodes.length === 0) return;

    const updatesMap: Record<string, { x: number; y: number; scaleX: number; scaleY: number; rotation: number }> = {};
    nodes.forEach((node) => {
      const id = node.id();
      if (id) {
        updatesMap[id] = {
          x: node.x(),
          y: node.y(),
          scaleX: node.scaleX(),
          scaleY: node.scaleY(),
          rotation: node.rotation(),
        };
      }
    });

    const userName = useAuthStore.getState().displayName || 'Someone';
    updateElements(updatesMap, `${userName} transformed ${nodes.length} items`);
  };

  const handleElementSelect = (id: string, e: any) => {
    const isShift = e && e.evt && e.evt.shiftKey;
    if (isShift) {
      toggleSelectedElement(id);
    } else {
      setSelectedElements([id]);
    }
  };

  return (
    <Layer ref={layerRef}>
      {elements.map((element) => {
        const isSelected = selectedElementIds.includes(element.id);
        switch (element.type) {
          case 'text':
            return (
              <CanvasTextElement
                key={element.id}
                element={element}
                isSelected={isSelected}
                onSelect={(e) => handleElementSelect(element.id, e)}
              />
            );
          case 'image':
            return (
              <CanvasImageElement
                key={element.id}
                element={element}
                isSelected={isSelected}
                onSelect={(e) => handleElementSelect(element.id, e)}
              />
            );
          case 'polaroid':
            return (
              <PolaroidFrame
                key={element.id}
                element={element}
                isSelected={isSelected}
                onSelect={(e) => handleElementSelect(element.id, e)}
              />
            );
          case 'decoration':
            return (
              <DecorationElement
                key={element.id}
                element={element}
                isSelected={isSelected}
                onSelect={(e) => handleElementSelect(element.id, e)}
              />
            );
          default:
            return null;
        }
      })}

      {/* Transformer for selected elements */}
      <Transformer
        ref={transformerRef}
        onTransformEnd={handleTransformEnd}
        borderStroke="#c9783a"
        borderStrokeWidth={1.5}
        anchorStroke="#c9783a"
        anchorFill="#fff8f0"
        anchorSize={8}
        anchorCornerRadius={2}
        rotateEnabled={true}
        keepRatio={false}
        boundBoxFunc={(oldBox, newBox) => {
          // Minimum size constraint
          if (Math.abs(newBox.width) < 20 || Math.abs(newBox.height) < 20) {
            return oldBox;
          }
          return newBox;
        }}
      />
    </Layer>
  );
}

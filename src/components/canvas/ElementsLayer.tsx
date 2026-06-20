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
import CanvasTextElement from '@/components/text/TextElement';
import CanvasImageElement from '@/components/images/ImageElement';
import PolaroidFrame from '@/components/images/PolaroidFrame';
import DecorationElement from '@/components/decorations/DecorationElement';

export default function ElementsLayer() {
  const elements = useCanvasStore(useShallow((s) => s.getVisibleElements()));
  const selectedElementId = useCanvasStore((s) => s.selectedElementId);
  const setSelectedElement = useCanvasStore((s) => s.setSelectedElement);
  const transformerRef = useRef<Konva.Transformer>(null);
  const layerRef = useRef<Konva.Layer>(null);

  // Attach transformer to selected node
  useEffect(() => {
    const transformer = transformerRef.current;
    if (!transformer || !layerRef.current) return;

    if (selectedElementId) {
      const node = layerRef.current.findOne(`#${selectedElementId}`);
      if (node && node.name() !== 'editing') {
        transformer.nodes([node]);
        transformer.getLayer()?.batchDraw();
        return;
      }
    }
    transformer.nodes([]);
    transformer.getLayer()?.batchDraw();
  }); // Run on every render to stay in sync with editing state

  return (
    <Layer ref={layerRef}>
      {elements.map((element) => {
        switch (element.type) {
          case 'text':
            return (
              <CanvasTextElement
                key={element.id}
                element={element}
                isSelected={element.id === selectedElementId}
                onSelect={() => setSelectedElement(element.id)}
              />
            );
          case 'image':
            return (
              <CanvasImageElement
                key={element.id}
                element={element}
                isSelected={element.id === selectedElementId}
                onSelect={() => setSelectedElement(element.id)}
              />
            );
          case 'polaroid':
            return (
              <PolaroidFrame
                key={element.id}
                element={element}
                isSelected={element.id === selectedElementId}
                onSelect={() => setSelectedElement(element.id)}
              />
            );
          case 'decoration':
            return (
              <DecorationElement
                key={element.id}
                element={element}
                isSelected={element.id === selectedElementId}
                onSelect={() => setSelectedElement(element.id)}
              />
            );
          default:
            return null;
        }
      })}

      {/* Transformer for selected element */}
      <Transformer
        ref={transformerRef}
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

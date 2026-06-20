'use client';

// ============================================================================
// Notebook Paper — Our Infinite Notebook
// ============================================================================
// Tiles the user's provided notebook_paper.jpg across the infinite canvas.
// Dynamically reads image dimensions so the tiles match exactly.
// ============================================================================

import React, { useEffect, useState, useMemo } from 'react';
import { Image as KonvaImage, Layer } from 'react-konva';
import { useCanvasStore } from '@/store/canvasStore';

export default function NotebookPaper() {
  const camera = useCanvasStore((s) => s.camera);
  const viewportSize = useCanvasStore((s) => s.viewportSize);
  const [paperImage, setPaperImage] = useState<HTMLImageElement | null>(null);
  const [tileW, setTileW] = useState(800);
  const [tileH, setTileH] = useState(1035);

  // Load the paper texture and read its actual dimensions
  useEffect(() => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      setTileW(img.naturalWidth);
      setTileH(img.naturalHeight);
      setPaperImage(img);
    };
    img.onerror = () => {
      console.warn('[NotebookPaper] Failed to load notebook_paper.jpg, using fallback');
      // If the image fails, create a simple warm paper color
      const canvas = document.createElement('canvas');
      canvas.width = 800;
      canvas.height = 1000;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#f5efe0';
      ctx.fillRect(0, 0, 800, 1000);
      // Ruled lines
      ctx.strokeStyle = 'rgba(120, 140, 160, 0.2)';
      ctx.lineWidth = 0.5;
      for (let y = 30; y < 1000; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(800, y);
        ctx.stroke();
      }
      // Margin
      ctx.strokeStyle = 'rgba(200, 100, 100, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(80, 0);
      ctx.lineTo(80, 1000);
      ctx.stroke();

      const fallbackImg = new window.Image();
      fallbackImg.onload = () => {
        setTileW(800);
        setTileH(1000);
        setPaperImage(fallbackImg);
      };
      fallbackImg.src = canvas.toDataURL();
    };
    img.src = '/notebook_paper.jpg';
  }, []);

  // Calculate which tiles are visible
  const tiles = useMemo(() => {
    if (!paperImage || tileW === 0 || tileH === 0) return [];

    const scale = camera.scale;
    const worldX = -camera.x / scale;
    const worldY = -camera.y / scale;
    const worldW = viewportSize.width / scale;
    const worldH = viewportSize.height / scale;

    // 1-tile buffer on each side for smooth scrolling
    const startCol = Math.floor(worldX / tileW) - 1;
    const endCol = Math.ceil((worldX + worldW) / tileW) + 1;
    const startRow = Math.floor(worldY / tileH) - 1;
    const endRow = Math.ceil((worldY + worldH) / tileH) + 1;

    const result: { x: number; y: number; key: string }[] = [];
    for (let col = startCol; col <= endCol; col++) {
      for (let row = startRow; row <= endRow; row++) {
        result.push({
          x: col * tileW,
          y: row * tileH,
          key: `${col}_${row}`,
        });
      }
    }
    return result;
  }, [camera.x, camera.y, camera.scale, viewportSize.width, viewportSize.height, paperImage, tileW, tileH]);

  if (!paperImage) return null;

  return (
    <Layer listening={false}>
      {tiles.map((tile) => (
        <KonvaImage
          key={tile.key}
          image={paperImage}
          x={tile.x}
          y={tile.y}
          width={tileW}
          height={tileH}
          perfectDrawEnabled={false}
          listening={false}
        />
      ))}
    </Layer>
  );
}

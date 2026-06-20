// ============================================================================
// Image Processor — Our Infinite Notebook
// ============================================================================
// Client-side image compression, thumbnail generation, and orientation fix.
// ============================================================================

/**
 * Compress an image file to a target max width and quality.
 */
export async function compressImage(
  file: File,
  maxWidth: number = 1920,
  quality: number = 0.85
): Promise<Blob> {
  const img = await loadImage(file);
  const { width, height } = calculateResizedDimensions(img.width, img.height, maxWidth);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, width, height);

  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => resolve(blob!),
      'image/jpeg',
      quality
    );
  });
}

/**
 * Generate a small thumbnail for viewport culling (shown when zoomed out far).
 */
export async function generateThumbnail(
  file: File,
  maxDim: number = 200
): Promise<Blob> {
  return compressImage(file, maxDim, 0.6);
}

/**
 * Get the natural dimensions of an image file.
 */
export async function getImageDimensions(
  file: File
): Promise<{ width: number; height: number }> {
  const img = await loadImage(file);
  return { width: img.width, height: img.height };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

function calculateResizedDimensions(
  origWidth: number,
  origHeight: number,
  maxDim: number
): { width: number; height: number } {
  if (origWidth <= maxDim && origHeight <= maxDim) {
    return { width: origWidth, height: origHeight };
  }
  const ratio = Math.min(maxDim / origWidth, maxDim / origHeight);
  return {
    width: Math.round(origWidth * ratio),
    height: Math.round(origHeight * ratio),
  };
}

// ============================================================================
// Paper Texture Generator — Our Infinite Notebook
// ============================================================================
// Procedural fallback: generates notebook paper texture via Canvas API.
// Used when no texture image is provided. Creates ruled lines, margin,
// paper grain, and subtle imperfections.
// ============================================================================

/**
 * Generate a notebook paper texture as a data URL.
 * The resulting image tiles seamlessly for infinite canvas use.
 */
export function generatePaperTexture(
  width: number = 800,
  height: number = 1000
): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // --- Base paper color (warm, slightly yellowed) ---
  ctx.fillStyle = '#f5efe0';
  ctx.fillRect(0, 0, width, height);

  // --- Subtle color variation (aged paper look) ---
  for (let i = 0; i < 5; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = Math.random() * 200 + 100;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, `rgba(210, 190, 160, ${Math.random() * 0.06})`);
    gradient.addColorStop(1, 'transparent');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }

  // --- Horizontal ruled lines ---
  const lineSpacing = 30;
  const startY = 20;
  ctx.strokeStyle = 'rgba(120, 140, 160, 0.25)';
  ctx.lineWidth = 0.7;

  for (let y = startY; y < height; y += lineSpacing) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // --- Left margin line (red) ---
  ctx.strokeStyle = 'rgba(200, 100, 100, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(80, 0);
  ctx.lineTo(80, height);
  ctx.stroke();

  // --- Paper grain noise ---
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    const noise = (Math.random() - 0.5) * 8;
    data[i] += noise;     // R
    data[i + 1] += noise; // G
    data[i + 2] += noise; // B
  }
  ctx.putImageData(imageData, 0, 0);

  // --- Subtle crease marks ---
  ctx.strokeStyle = 'rgba(180, 170, 150, 0.08)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const x1 = Math.random() * width;
    const y1 = Math.random() * height;
    const x2 = x1 + (Math.random() - 0.5) * 400;
    const y2 = y1 + (Math.random() - 0.5) * 400;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  return canvas.toDataURL('image/jpeg', 0.92);
}

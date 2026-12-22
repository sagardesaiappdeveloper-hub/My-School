import type { FrameStyle, PhotoAdjustments } from '../types';

export function buildCssFilter(adj: PhotoAdjustments): string {
  const sepiaAmt = Math.min(100, adj.warmth);
  const effectiveContrast = Math.max(40, adj.contrast - adj.fade * 0.45);
  const effectiveBrightness = adj.brightness + adj.fade * 0.28;
  return [
    `brightness(${effectiveBrightness}%)`,
    `contrast(${effectiveContrast}%)`,
    `saturate(${adj.saturation}%)`,
    `sepia(${sepiaAmt}%)`,
    `grayscale(${adj.grayscale}%)`,
  ].join(' ');
}

export async function downloadEnhancedPhoto(
  imageSrc: string,
  title: string,
  adjustments: PhotoAdjustments,
  frame: FrameStyle,
  year: string
): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const baseW = img.naturalWidth || 1200;
      const baseH = img.naturalHeight || 900;

      let padTop = 0;
      let padSide = 0;
      let padBottom = 0;
      if (frame === 'gold' || frame === 'royal' || frame === 'antique') {
        const p = Math.round(Math.min(baseW, baseH) * 0.045);
        padTop = p;
        padSide = p;
        padBottom = p;
      } else if (frame === 'polaroid') {
        const p = Math.round(Math.min(baseW, baseH) * 0.045);
        padTop = p;
        padSide = p;
        padBottom = Math.round(p * 3.1);
      }

      const canvas = document.createElement('canvas');
      canvas.width = baseW + padSide * 2;
      canvas.height = baseH + padTop + padBottom;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(false);
        return;
      }

      // Draw frame background
      if (frame === 'polaroid') {
        ctx.fillStyle = '#F8F2E4';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } else if (frame === 'royal') {
        ctx.fillStyle = '#2B1A4D';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } else if (frame === 'gold' || frame === 'antique') {
        ctx.fillStyle = '#1A0F30';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      // Apply filter and draw photo
      ctx.save();
      ctx.filter = buildCssFilter(adjustments);
      ctx.drawImage(img, padSide, padTop, baseW, baseH);
      ctx.restore();

      // Vignette overlay
      if (adjustments.vignette > 0 || frame === 'antique') {
        const strength = Math.max(adjustments.vignette / 100, frame === 'antique' ? 0.55 : 0);
        const cx = padSide + baseW / 2;
        const cy = padTop + baseH / 2;
        const r = Math.hypot(baseW, baseH) * 0.52;
        const grad = ctx.createRadialGradient(cx, cy, r * 0.45, cx, cy, r);
        grad.addColorStop(0, 'rgba(17,9,32,0)');
        grad.addColorStop(1, `rgba(17,9,32,${Math.min(0.85, strength)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(padSide, padTop, baseW, baseH);
      }

      // Decorative frame strokes
      if (frame === 'gold' || frame === 'royal' || frame === 'antique') {
        ctx.strokeStyle = frame === 'antique' ? '#C8962E' : '#E5B84B';
        ctx.lineWidth = Math.max(3, Math.round(padSide * 0.14));
        ctx.strokeRect(padSide * 0.35, padTop * 0.35, canvas.width - padSide * 0.7, canvas.height - padTop * 0.7);

        ctx.strokeStyle = 'rgba(229,184,75,0.55)';
        ctx.lineWidth = Math.max(1.5, Math.round(padSide * 0.05));
        ctx.strokeRect(padSide - 3, padTop - 3, baseW + 6, baseH + 6);
      } else if (frame === 'polaroid') {
        ctx.fillStyle = '#231540';
        const fontSize = Math.max(20, Math.round(padBottom * 0.28));
        ctx.font = `600 ${fontSize}px Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const label = year ? `${title} · ${year}` : title;
        ctx.fillText(label, canvas.width / 2, padTop + baseH + padBottom * 0.5);
      }

      try {
        const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
        const link = document.createElement('a');
        const safeName = title.replace(/[^\w\u0900-\u097F-]+/g, '_').slice(0, 48) || 'magic_moment';
        link.href = dataUrl;
        link.download = `Magic_Moment_${safeName}.jpg`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        resolve(true);
      } catch {
        resolve(false);
      }
    };
    img.onerror = () => resolve(false);
    img.src = imageSrc;
  });
}

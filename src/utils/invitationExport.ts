import { toJpeg, toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

function triggerDownload(dataUrl: string, fileName: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',');
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(parts[1] || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function safeName(raw: string): string {
  return (raw || 'magic_moment_patrika')
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60) || 'magic_moment_patrika';
}

export async function renderCardToPng(node: HTMLElement): Promise<string> {
  return toPng(node, {
    pixelRatio: 2,
    cacheBust: true,
    backgroundColor: '#FFF8EB',
  });
}

export async function downloadCardAsPng(node: HTMLElement, baseName: string): Promise<void> {
  const dataUrl = await renderCardToPng(node);
  triggerDownload(dataUrl, `${safeName(baseName)}.png`);
}

export async function downloadCardAsJpg(node: HTMLElement, baseName: string): Promise<void> {
  const dataUrl = await toJpeg(node, {
    quality: 0.94,
    pixelRatio: 2,
    cacheBust: true,
    backgroundColor: '#FFF8EB',
  });
  triggerDownload(dataUrl, `${safeName(baseName)}.jpg`);
}

export async function buildCardPdfBlob(node: HTMLElement): Promise<Blob> {
  const dataUrl = await toPng(node, {
    pixelRatio: 2,
    cacheBust: true,
    backgroundColor: '#FFF8EB',
  });
  const rect = node.getBoundingClientRect();
  const w = Math.max(300, rect.width);
  const h = Math.max(400, rect.height);
  const pdf = new jsPDF({
    orientation: w > h ? 'landscape' : 'portrait',
    unit: 'pt',
    format: [w, h],
  });
  pdf.addImage(dataUrl, 'PNG', 0, 0, w, h, undefined, 'FAST');
  return pdf.output('blob');
}

export async function downloadCardAsPdf(node: HTMLElement, baseName: string): Promise<void> {
  const blob = await buildCardPdfBlob(node);
  const url = URL.createObjectURL(blob);
  triggerDownload(url, `${safeName(baseName)}.pdf`);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Shares the actual PNG image or PDF via Web Share API (works natively on Android/iOS WhatsApp).
 * Returns 'shared' if native share succeeded, or 'fallback' if caller should open WhatsApp Web text share.
 */
export async function shareCardViaDevice(
  node: HTMLElement,
  baseName: string,
  text: string,
  format: 'png' | 'pdf' = 'png'
): Promise<'shared' | 'fallback'> {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      return 'fallback';
    }
    const file =
      format === 'pdf'
        ? new File([await buildCardPdfBlob(node)], `${safeName(baseName)}.pdf`, {
            type: 'application/pdf',
          })
        : new File([dataUrlToBlob(await renderCardToPng(node))], `${safeName(baseName)}.png`, {
            type: 'image/png',
          });

    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: baseName,
        text,
        files: [file],
      });
      return 'shared';
    }
    return 'fallback';
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return 'shared';
    }
    return 'fallback';
  }
}

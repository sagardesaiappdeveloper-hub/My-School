export interface OptimizedMediaResult {
  blob: Blob;
  mimeType: string;
  fileName: string;
  width: number;
  height: number;
  originalSize: number;
  compressedSize: number;
  wasCompressed: boolean;
  wasAutoOriented: boolean;
  previewUrl: string;
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

export function getSavingsPercent(original?: number, compressed?: number): number {
  if (!original || !compressed || compressed >= original) return 0;
  return Math.round(((original - compressed) / original) * 100);
}

function replaceExtension(fileName: string, newExt: string): string {
  const base = fileName.replace(/\.[^/.]+$/, '');
  return `${base}.${newExt}`;
}

/**
 * Decodes an image while honoring EXIF orientation ('from-image'),
 * applies an optional extra manual rotation (0/90/180/270 deg),
 * scales down oversized dimensions to maxEdge (preserving aspect ratio),
 * and re-encodes as compact WebP (falling back to JPEG).
 */
export async function optimizeImageFile(
  file: File | Blob,
  fileName: string,
  extraRotation = 0,
  maxEdge = 1600
): Promise<OptimizedMediaResult> {
  const originalSize = file.size;
  const normalizedRot = ((extraRotation % 360) + 360) % 360;

  let source: CanvasImageSource;
  let srcW = 0;
  let srcH = 0;
  let closeBitmap: (() => void) | null = null;
  let usedAutoOrientation = false;

  try {
    const bitmap = await createImageBitmap(file, {
      imageOrientation: 'from-image',
    });
    source = bitmap;
    srcW = bitmap.width;
    srcH = bitmap.height;
    closeBitmap = () => bitmap.close();
    usedAutoOrientation = true;
  } catch {
    const tempUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = tempUrl;
    });
    URL.revokeObjectURL(tempUrl);
    source = img;
    srcW = img.naturalWidth || img.width;
    srcH = img.naturalHeight || img.height;
  }

  const swapAxes = normalizedRot === 90 || normalizedRot === 270;
  const orientedW = swapAxes ? srcH : srcW;
  const orientedH = swapAxes ? srcW : srcH;

  const scale = Math.min(1, maxEdge / Math.max(orientedW, orientedH, 1));
  const outW = Math.max(1, Math.round(orientedW * scale));
  const outH = Math.max(1, Math.round(orientedH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    closeBitmap?.();
    const previewUrl = URL.createObjectURL(file);
    return {
      blob: file,
      mimeType: file.type || 'image/jpeg',
      fileName,
      width: orientedW,
      height: orientedH,
      originalSize,
      compressedSize: originalSize,
      wasCompressed: false,
      wasAutoOriented: usedAutoOrientation,
      previewUrl,
    };
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((normalizedRot * Math.PI) / 180);

  const drawW = swapAxes ? outH : outW;
  const drawH = swapAxes ? outW : outH;
  ctx.drawImage(source, -drawW / 2, -drawH / 2, drawW, drawH);
  closeBitmap?.();

  // Prefer WebP for best size reduction, fallback to JPEG
  let encoded = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/webp', 0.8)
  );
  let outMime = 'image/webp';
  let outName = replaceExtension(fileName, 'webp');

  if (!encoded || encoded.type !== 'image/webp') {
    encoded = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.82)
    );
    outMime = 'image/jpeg';
    outName = replaceExtension(fileName, 'jpg');
  }

  // Always keep the re-encoded upright blob when rotation is applied or compression helped;
  // for EXIF-tagged photos, baking upright pixels prevents sideways thumbnails in Drive.
  const finalBlob =
    encoded && (normalizedRot !== 0 || usedAutoOrientation || encoded.size < originalSize || originalSize > 250 * 1024)
      ? encoded
      : file;
  const finalMime = finalBlob === encoded ? outMime : file.type || 'image/jpeg';
  const finalName = finalBlob === encoded ? outName : fileName;

  return {
    blob: finalBlob,
    mimeType: finalMime,
    fileName: finalName,
    width: outW,
    height: outH,
    originalSize,
    compressedSize: finalBlob.size,
    wasCompressed: finalBlob.size < originalSize,
    wasAutoOriented: usedAutoOrientation || normalizedRot !== 0,
    previewUrl: URL.createObjectURL(finalBlob),
  };
}

/**
 * Inspects video dimensions and optionally rotates/compresses compact web videos
 * using canvas + MediaRecorder capped at 720px and ~1.1 Mbps.
 * Falls back gracefully to the original file for very long clips or unsupported browsers
 * so the UI never hangs.
 */
export async function optimizeVideoFile(
  file: File,
  extraRotation = 0,
  onProgress?: (pct: number) => void
): Promise<OptimizedMediaResult> {
  const originalSize = file.size;
  const normalizedRot = ((extraRotation % 360) + 360) % 360;
  const srcUrl = URL.createObjectURL(file);

  const meta = await new Promise<{ width: number; height: number; duration: number }>((resolve) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    v.playsInline = true;
    const done = (w: number, h: number, d: number) => {
      resolve({ width: w, height: h, duration: Number.isFinite(d) ? d : 0 });
    };
    v.onloadedmetadata = () => done(v.videoWidth || 1280, v.videoHeight || 720, v.duration);
    v.onerror = () => done(1280, 720, 0);
    v.src = srcUrl;
  });

  const canRecord =
    typeof MediaRecorder !== 'undefined' &&
    typeof HTMLCanvasElement !== 'undefined' &&
    'captureStream' in HTMLCanvasElement.prototype;

  // Preserve the original file untouched when no manual rotation is requested so that
  // native stereo audio, quality, and phone orientation metadata are 100% preserved.
  const needsWork =
    canRecord &&
    meta.duration > 0 &&
    meta.duration <= 90 &&
    normalizedRot !== 0;

  if (!needsWork) {
    return {
      blob: file,
      mimeType: file.type || 'video/mp4',
      fileName: file.name,
      width: meta.width,
      height: meta.height,
      originalSize,
      compressedSize: originalSize,
      wasCompressed: false,
      wasAutoOriented: normalizedRot !== 0,
      previewUrl: srcUrl,
    };
  }

  try {
    const compressed = await transcodeVideoWithCanvas(srcUrl, meta, normalizedRot, onProgress);
    if (compressed && (normalizedRot !== 0 || compressed.blob.size < originalSize)) {
      URL.revokeObjectURL(srcUrl);
      return {
        blob: compressed.blob,
        mimeType: compressed.mimeType,
        fileName: replaceExtension(file.name, 'webm'),
        width: compressed.width,
        height: compressed.height,
        originalSize,
        compressedSize: compressed.blob.size,
        wasCompressed: compressed.blob.size < originalSize,
        wasAutoOriented: true,
        previewUrl: URL.createObjectURL(compressed.blob),
      };
    }
  } catch {
    // Graceful fallback below
  }

  return {
    blob: file,
    mimeType: file.type || 'video/mp4',
    fileName: file.name,
    width: meta.width,
    height: meta.height,
    originalSize,
    compressedSize: originalSize,
    wasCompressed: false,
    wasAutoOriented: false,
    previewUrl: srcUrl,
  };
}

function transcodeVideoWithCanvas(
  srcUrl: string,
  meta: { width: number; height: number; duration: number },
  rotationDeg: number,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; mimeType: string; width: number; height: number } | null> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.src = srcUrl;
    video.muted = false;
    video.volume = 1;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';

    const swapAxes = rotationDeg === 90 || rotationDeg === 270;
    const orientedW = swapAxes ? meta.height : meta.width;
    const orientedH = swapAxes ? meta.width : meta.height;
    const maxEdge = 1080;
    const scale = Math.min(1, maxEdge / Math.max(orientedW, orientedH, 1));
    const outW = Math.max(2, Math.round((orientedW * scale) / 2) * 2);
    const outH = Math.max(2, Math.round((orientedH * scale) / 2) * 2);

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve(null);
      return;
    }

    const preferredTypes = [
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9,opus',
      'video/webm',
    ];
    const supportedType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
    if (!supportedType) {
      resolve(null);
      return;
    }

    const stream = canvas.captureStream(24);
    let audioCtx: AudioContext | null = null;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        audioCtx = new AudioCtx();
        const sourceNode = audioCtx.createMediaElementSource(video);
        const destNode = audioCtx.createMediaStreamDestination();
        sourceNode.connect(destNode);
        // Intentionally do NOT connect to audioCtx.destination so processing stays quiet while recording audio
        destNode.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
      }
    } catch {
      // Fallback: try video.captureStream() inside oncanplay
    }

    let recorder: MediaRecorder | null = null;
    const chunks: BlobPart[] = [];
    let finished = false;
    let rafId = 0;

    const cleanupAudio = () => {
      if (audioCtx) {
        audioCtx.close().catch(() => {});
        audioCtx = null;
      }
    };

    const finish = (blob: Blob | null) => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(rafId);
      video.pause();
      cleanupAudio();
      if (blob && blob.size > 0) {
        resolve({ blob, mimeType: 'video/webm', width: outW, height: outH });
      } else {
        resolve(null);
      }
    };

    const drawFrame = () => {
      if (finished || video.paused || video.ended) return;
      ctx.save();
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, outW, outH);
      ctx.translate(outW / 2, outH / 2);
      ctx.rotate((rotationDeg * Math.PI) / 180);
      const drawW = swapAxes ? outH : outW;
      const drawH = swapAxes ? outW : outH;
      ctx.drawImage(video, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      if (meta.duration > 0 && onProgress) {
        onProgress(Math.min(99, Math.round((video.currentTime / meta.duration) * 100)));
      }
      rafId = requestAnimationFrame(drawFrame);
    };

    video.onended = () => {
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      else finish(null);
    };
    video.onerror = () => finish(null);

    const timeoutMs = Math.max(15000, (meta.duration + 12) * 1000);
    window.setTimeout(() => {
      if (!finished) {
        if (recorder && recorder.state !== 'inactive') recorder.stop();
        else finish(null);
      }
    }, timeoutMs);

    video.oncanplay = () => {
      if (finished || recorder) return;
      try {
        if (stream.getAudioTracks().length === 0) {
          const videoWithCapture = video as HTMLVideoElement & { captureStream?: () => MediaStream };
          if (typeof videoWithCapture.captureStream === 'function') {
            videoWithCapture.captureStream().getAudioTracks().forEach((track) => stream.addTrack(track));
          }
        }
        recorder = new MediaRecorder(stream, {
          mimeType: supportedType,
          videoBitsPerSecond: 1_500_000,
          audioBitsPerSecond: 128_000,
        });
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };
        recorder.onstop = () => {
          onProgress?.(100);
          finish(new Blob(chunks, { type: 'video/webm' }));
        };
        recorder.onerror = () => finish(null);

        if (audioCtx && audioCtx.state === 'suspended') {
          void audioCtx.resume();
        }
        recorder.start(250);
        video.playbackRate = 1;
        video.play().then(drawFrame).catch(() => finish(null));
      } catch {
        finish(null);
      }
    };
  });
}

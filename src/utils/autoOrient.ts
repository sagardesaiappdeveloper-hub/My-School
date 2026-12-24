import type { MemoryItem } from '../types';
import { getAuthJsonHeaders } from './firebase';
import { fetchDriveMediaBlobUrl } from './googleDrive';

const AUTO_ORIENT_PREF_KEY = 'magic_moment_auto_orient_v1';
const AUTO_ORIENT_CHECKED_KEY = 'magic_moment_auto_orient_checked_v1';
const AUTO_ORIENT_MANUAL_KEY = 'magic_moment_manual_orient_v1';

export type RotationDeg = 0 | 90 | 180 | 270;

export function loadAutoOrientEnabled(): boolean {
  try {
    const saved = localStorage.getItem(AUTO_ORIENT_PREF_KEY);
    if (saved === '0' || saved === 'false') return false;
    return true; // enabled by default so sideways photos straighten automatically
  } catch {
    return true;
  }
}

export function saveAutoOrientEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_ORIENT_PREF_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

export function getCheckedOrientIds(): Set<string> {
  try {
    const raw = localStorage.getItem(AUTO_ORIENT_CHECKED_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((v): v is string => typeof v === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

export function markOrientChecked(ids: string[]): void {
  try {
    const current = getCheckedOrientIds();
    ids.forEach((id) => current.add(id));
    // Keep bounded so localStorage stays tiny
    const trimmed = Array.from(current).slice(-1000);
    localStorage.setItem(AUTO_ORIENT_CHECKED_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage errors
  }
}

export function getManualOrientIds(): Set<string> {
  try {
    const raw = localStorage.getItem(AUTO_ORIENT_MANUAL_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((v): v is string => typeof v === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

export function markManualOrientLocked(id: string): void {
  try {
    const current = getManualOrientIds();
    current.add(id);
    const trimmed = Array.from(current).slice(-1000);
    localStorage.setItem(AUTO_ORIENT_MANUAL_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage errors
  }
}

export function clearCheckedOrientIds(): void {
  try {
    localStorage.removeItem(AUTO_ORIENT_CHECKED_KEY);
  } catch {
    // Ignore
  }
}

function normalizeDeg(val: unknown): RotationDeg {
  const n = Number(val);
  if (n === 90 || n === 180 || n === 270) return n;
  return 0;
}

/**
 * Downscales an image Blob to a compact JPEG base64 string (max 640px edge)
 * so orientation detection is fast and uses minimal bandwidth.
 */
export async function blobToSmallJpegBase64(blob: Blob): Promise<{ base64: string; mimeType: string } | null> {
  try {
    const maxEdge = 640;
    let source: CanvasImageSource;
    let srcW = 0;
    let srcH = 0;
    let closeFn: (() => void) | null = null;

    try {
      // 'none' isn't desired because we want to see the image as the browser renders it
      const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      source = bitmap;
      srcW = bitmap.width;
      srcH = bitmap.height;
      closeFn = () => bitmap.close();
    } catch {
      const url = URL.createObjectURL(blob);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('load failed'));
        el.src = url;
      });
      URL.revokeObjectURL(url);
      source = img;
      srcW = img.naturalWidth || img.width;
      srcH = img.naturalHeight || img.height;
    }

    if (srcW < 10 || srcH < 10) {
      closeFn?.();
      return null;
    }

    const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      closeFn?.();
      return null;
    }
    ctx.drawImage(source, 0, 0, w, h);
    closeFn?.();

    const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    return { base64: dataUrl.slice(commaIdx + 1), mimeType: 'image/jpeg' };
  } catch {
    return null;
  }
}

/**
 * Calls server-side Gemini Vision endpoint to detect clockwise rotation (0/90/180/270)
 * needed to display the given image upright.
 */
export async function detectImageRotationFromBlob(blob: Blob): Promise<RotationDeg> {
  const compact = await blobToSmallJpegBase64(blob);
  if (!compact) return 0;
  try {
    const authHeaders = await getAuthJsonHeaders();
    const res = await fetch('/api/detect-orientation', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        imageBase64: compact.base64,
        mimeType: compact.mimeType,
      }),
    });
    if (!res.ok) return 0;
    const data = (await res.json()) as { rotation?: unknown };
    return normalizeDeg(data.rotation);
  } catch {
    return 0;
  }
}

/**
 * Detects the needed clockwise rotation (0/90/180/270) for an existing MemoryItem photo.
 * Prefers local blob/data URLs, then server-fetched Google Drive thumbnail URL,
 * with Drive API fallback if the current user owns the file.
 */
export async function detectMemoryRotation(
  memory: MemoryItem,
  accessToken?: string | null,
  isOwner = false
): Promise<RotationDeg | null> {
  if (memory.mediaType === 'video') return 0;

  // 1) Local blob / data URL already in browser memory
  if (memory.imageSrc && (memory.imageSrc.startsWith('blob:') || memory.imageSrc.startsWith('data:'))) {
    try {
      const r = await fetch(memory.imageSrc);
      const blob = await r.blob();
      return await detectImageRotationFromBlob(blob);
    } catch {
      // fall through to Drive URL
    }
  }

  // 2) Server-side fetch of Google Drive thumbnail URL (avoids browser CORS canvas taint)
  if (memory.driveFileId) {
    const thumbUrl = `https://drive.google.com/thumbnail?id=${encodeURIComponent(memory.driveFileId)}&sz=w640`;
    try {
      const authHeaders = await getAuthJsonHeaders();
      const res = await fetch('/api/detect-orientation', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ imageUrl: thumbUrl }),
      });
      if (res.ok) {
        const data = (await res.json()) as { rotation?: unknown };
        return normalizeDeg(data.rotation);
      }
    } catch {
      // fall through
    }

    // 3) Owner fallback via authenticated Drive download
    if (isOwner && accessToken) {
      try {
        const blobUrl = await fetchDriveMediaBlobUrl(accessToken, memory.driveFileId);
        const r = await fetch(blobUrl);
        const blob = await r.blob();
        return await detectImageRotationFromBlob(blob);
      } catch {
        return null;
      }
    }
  }

  return null;
}

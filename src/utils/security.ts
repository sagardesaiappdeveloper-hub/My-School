import type { ApprovalStatus, FrameStyle, FriendContact, FriendshipNote, PhotoAdjustments } from '../types';

export const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
]);

export const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/ogg',
]);

export const MAX_IMAGE_FILE_BYTES = 25 * 1024 * 1024; // 25 MB pre-compression
export const MAX_VIDEO_FILE_BYTES = 100 * 1024 * 1024; // 100 MB
export const MAX_NOTES_COUNT = 200;
export const MAX_FRIENDS_COUNT = 500;

const DRIVE_ID_RE = /^[a-zA-Z0-9_-]{10,128}$/;
const ALLOWED_FRAMES: FrameStyle[] = ['none', 'gold', 'royal', 'polaroid', 'antique'];
const TRUSTED_THUMB_HOST_RE = /(^|\.)(googleusercontent\.com|google\.com|gstatic\.com)$/i;

export function isValidDriveFileId(id: string): boolean {
  return typeof id === 'string' && DRIVE_ID_RE.test(id);
}

export function assertValidDriveFileId(id: string): string {
  if (!isValidDriveFileId(id)) {
    throw new Error('Invalid Google Drive file identifier');
  }
  return encodeURIComponent(id);
}

export function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export function sanitizeFileName(name: string): string {
  const cleaned = name
    .replace(/[/\\:*?"<>|\u0000-\u001F\u007F]/g, '_')
    .replace(/\.\.+/g, '.')
    .trim();
  return (cleaned || 'magic_moment').slice(0, 120);
}

export function validateUploadFile(file: File): {
  ok: boolean;
  mediaType?: 'image' | 'video';
  reason?: 'mime' | 'size';
} {
  const mime = (file.type || '').toLowerCase();
  if (ALLOWED_IMAGE_MIMES.has(mime)) {
    if (file.size > MAX_IMAGE_FILE_BYTES) {
      return { ok: false, reason: 'size' };
    }
    return { ok: true, mediaType: 'image' };
  }
  if (ALLOWED_VIDEO_MIMES.has(mime)) {
    if (file.size > MAX_VIDEO_FILE_BYTES) {
      return { ok: false, reason: 'size' };
    }
    return { ok: true, mediaType: 'video' };
  }
  return { ok: false, reason: 'mime' };
}

export function isSafeMediaUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  if (
    url.startsWith('blob:') ||
    url.startsWith('/src/assets/') ||
    url.startsWith('/assets/aistudio/')
  ) {
    return true;
  }
  if (url.startsWith('data:image/')) {
    // Allow only safe raster data URLs, never data:image/svg+xml
    return /^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(url);
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeDriveThumbnailUrl(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return '';
    if (!TRUSTED_THUMB_HOST_RE.test(parsed.hostname)) return '';
    return raw.replace(/=s\d+$/, '=s960');
  } catch {
    return '';
  }
}

function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.max(min, Math.min(max, n));
}

export function sanitizeFrameStyle(raw?: string): FrameStyle {
  return ALLOWED_FRAMES.includes(raw as FrameStyle) ? (raw as FrameStyle) : 'none';
}

export function sanitizeAdjustments(rawJson: string | undefined, presetId: string): PhotoAdjustments {
  const defaults: PhotoAdjustments = {
    presetId: (presetId || 'original').slice(0, 32),
    brightness: 100,
    contrast: 100,
    saturation: 100,
    warmth: 0,
    fade: 0,
    vignette: 0,
    grayscale: 0,
  };
  if (!rawJson) return defaults;
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return defaults;
    return {
      presetId: defaults.presetId,
      brightness: clampNum(parsed.b, 50, 160, 100),
      contrast: clampNum(parsed.c, 50, 160, 100),
      saturation: clampNum(parsed.s, 0, 180, 100),
      warmth: clampNum(parsed.w, 0, 100, 0),
      fade: clampNum(parsed.f, 0, 40, 0),
      vignette: clampNum(parsed.v, 0, 80, 0),
      grayscale: clampNum(parsed.g, 0, 100, 0),
    };
  } catch {
    return defaults;
  }
}

export function sanitizeApprovalStatus(raw: unknown, fallback: ApprovalStatus = 'approved'): ApprovalStatus {
  if (raw === 'pending' || raw === 'approved' || raw === 'rejected') return raw;
  return fallback;
}

export function sanitizePlainText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

export function sanitizeImportedNotes(raw: unknown): FriendshipNote[] {
  if (!Array.isArray(raw)) return [];
  const out: FriendshipNote[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < raw.length && out.length < MAX_NOTES_COUNT; i++) {
    const entry = raw[i];
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const author = sanitizePlainText(obj.author, 80);
    const batch = sanitizePlainText(obj.batch, 40) || 'Friends';

    let mr = '';
    let hi = '';
    let en = '';
    if (obj.message && typeof obj.message === 'object') {
      const msg = obj.message as Record<string, unknown>;
      mr = sanitizePlainText(msg.mr, 800);
      hi = sanitizePlainText(msg.hi, 800);
      en = sanitizePlainText(msg.en, 800);
    }
    const fallbackMsg = mr || hi || en;
    if (!author || !fallbackMsg) continue;

    const rawId = sanitizePlainText(obj.id, 64);
    const id = rawId && !seenIds.has(rawId) ? rawId : `note-imp-${Date.now()}-${i}`;
    seenIds.add(id);

    const createdAt =
      typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) && obj.createdAt > 0
        ? Math.floor(obj.createdAt)
        : Date.now() - i;

    out.push({
      id,
      author,
      batch,
      message: {
        mr: mr || fallbackMsg,
        hi: hi || fallbackMsg,
        en: en || fallbackMsg,
      },
      createdAt,
      isCustom: true,
      approvalStatus: sanitizeApprovalStatus(obj.approvalStatus, 'approved'),
    });
  }

  return out;
}

export function sanitizePhoneDigits(raw: unknown): string {
  if (typeof raw !== 'string' && typeof raw !== 'number') return '';
  return String(raw).replace(/\D/g, '').slice(0, 15);
}

function normalizeCallableDigits(raw: string): string {
  const digits = sanitizePhoneDigits(raw);
  if (digits.length < 7) return '';
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `91${digits}`;
  }
  return digits;
}

export function buildTelUrl(phone: string): string | null {
  const digits = sanitizePhoneDigits(phone);
  if (digits.length < 7) return null;
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `tel:+91${digits}`;
  }
  if (digits.startsWith('91') && digits.length === 12) {
    return `tel:+${digits}`;
  }
  return `tel:${digits}`;
}

export function buildWhatsAppUrl(phone: string): string | null {
  const normalized = normalizeCallableDigits(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}`;
}

export function formatPhoneDisplay(phone: string): string {
  const digits = sanitizePhoneDigits(phone);
  if (!digits) return '';
  if (digits.length === 10) {
    return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  return digits;
}

export function sanitizeBirthDate(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 1000 && raw < 100000) {
    // Excel serial date (epoch 1899-12-30)
    const ms = Math.round((raw - 25569) * 86400 * 1000);
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime())) {
      const yyyy = d.getUTCFullYear();
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(d.getUTCDate()).padStart(2, '0');
      if (yyyy >= 1900 && yyyy <= 2100) return `${yyyy}-${mm}-${dd}`;
    }
    return '';
  }
  const s = String(raw).trim();
  if (!s) return '';
  // YYYY-MM-DD or YYYY/MM/DD
  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (iso) {
    const yyyy = Number(iso[1]);
    const mm = Number(iso[2]);
    const dd = Number(iso[3]);
    if (yyyy >= 1900 && yyyy <= 2100 && mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      return `${String(yyyy)}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    }
  }
  // DD-MM-YYYY or DD/MM/YYYY
  const dmy = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmy) {
    const dd = Number(dmy[1]);
    const mm = Number(dmy[2]);
    const yyyy = Number(dmy[3]);
    if (yyyy >= 1900 && yyyy <= 2100 && mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      return `${String(yyyy)}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    }
  }
  return '';
}

export function sanitizeImportedFriends(raw: unknown): FriendContact[] {
  if (!Array.isArray(raw)) return [];
  const out: FriendContact[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < raw.length && out.length < MAX_FRIENDS_COUNT; i++) {
    const entry = raw[i];
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const name = sanitizePlainText(obj.name, 100);
    const phone = sanitizePhoneDigits(obj.phone);
    if (!name && !phone) continue;

    const village = sanitizePlainText(obj.village, 80);
    const currentLocation = sanitizePlainText(obj.currentLocation, 100);
    const school = sanitizePlainText(obj.school, 100);
    const addedBy = sanitizePlainText(obj.addedBy, 100) || undefined;
    const birthDate = sanitizeBirthDate(obj.birthDate);

    const rawId = sanitizePlainText(obj.id, 64);
    const id = rawId && !seenIds.has(rawId) ? rawId : `friend-${Date.now()}-${i}`;
    seenIds.add(id);

    const createdAt =
      typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) && obj.createdAt > 0
        ? Math.floor(obj.createdAt)
        : Date.now() - i;

    out.push({
      id,
      name: name || phone,
      phone,
      village,
      currentLocation,
      school,
      addedBy,
      birthDate,
      isBlocked: Boolean(obj.isBlocked),
      canViewOthersPhones: obj.canViewOthersPhones === undefined ? true : Boolean(obj.canViewOthersPhones),
      hideMyPhone: Boolean(obj.hideMyPhone),
      approvalStatus: sanitizeApprovalStatus(obj.approvalStatus, 'approved'),
      createdAt,
    });
  }

  return out;
}


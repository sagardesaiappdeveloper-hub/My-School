import type { FriendContact, FriendshipNote, MemoryCategory, MemoryItem } from '../types';
import {
  ALLOWED_IMAGE_MIMES,
  ALLOWED_VIDEO_MIMES,
  assertValidDriveFileId,
  escapeDriveQueryValue,
  sanitizeAdjustments,
  sanitizeApprovalStatus,
  sanitizeDriveThumbnailUrl,
  sanitizeFileName,
  sanitizeFrameStyle,
  sanitizeImportedFriends,
  sanitizeImportedNotes,
  sanitizePlainText,
} from './security';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_NAME = 'Magic Moment';
const NOTES_FILE_NAME = 'magic_moment_notes.json';
const FRIENDS_FILE_NAME = 'magic_moment_friends.json';

let cachedFolderId: string | null = null;
const mediaUrlCache = new Map<string, string>();

export class DriveAuthError extends Error {
  constructor(message = 'Google Drive session expired') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

interface DriveFileRecord {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  createdTime?: string;
  thumbnailLink?: string;
  appProperties?: Record<string, string>;
}

function handleStatus(res: Response) {
  if (res.status === 401) {
    throw new DriveAuthError();
  }
}

async function readDriveError(res: Response, fallback: string): Promise<Error> {
  try {
    const body = (await res.json()) as {
      error?: {
        code?: number;
        message?: string;
        errors?: Array<{ reason?: string; message?: string }>;
      };
    };
    const reason = body?.error?.errors?.[0]?.reason || '';
    const message = body?.error?.message || '';
    if (
      res.status === 403 &&
      (reason === 'insufficientPermissions' ||
        /insufficient.*scope|insufficient authentication scopes/i.test(message))
    ) {
      return new DriveAuthError(
        'Google Drive permission was not granted. Please sign in again and allow Google Drive access.'
      );
    }
    if (res.status === 403 && (reason === 'accessNotConfigured' || /has not been used in project|is disabled/i.test(message))) {
      return new Error('Google Drive API is disabled in Google Cloud project. Please enable Google Drive API in Cloud Console.');
    }
    if (message) {
      return new Error(`${message} (HTTP ${res.status})`);
    }
  } catch {
    // ignore JSON parse failure
  }
  return new Error(`${fallback} (HTTP ${res.status})`);
}

export function resetDriveCaches() {
  cachedFolderId = null;
  mediaUrlCache.forEach((url) => URL.revokeObjectURL(url));
  mediaUrlCache.clear();
}

export function getSharedDriveImageUrl(fileId: string): string {
  const safeId = assertValidDriveFileId(fileId);
  return `https://drive.google.com/thumbnail?id=${safeId}&sz=w1600`;
}

export function getSharedDriveVideoPreviewUrl(fileId: string): string {
  const safeId = assertValidDriveFileId(fileId);
  return `https://drive.google.com/file/d/${safeId}/preview`;
}

/**
 * Grants read-only "anyone with link" access on a file created by this app so other
 * signed-in alumni members can view the photo/video inside the shared Magic Moment album.
 */
export async function shareDriveFileForViewing(token: string, fileId: string): Promise<boolean> {
  const safeId = assertValidDriveFileId(fileId);
  try {
    const res = await fetch(`${DRIVE_API}/files/${safeId}/permissions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        role: 'reader',
        type: 'anyone',
      }),
    });
    if (res.status === 401) {
      throw new DriveAuthError();
    }
    return res.ok;
  } catch (err) {
    if (err instanceof DriveAuthError) throw err;
    return false;
  }
}

export async function ensureMagicMomentFolder(token: string): Promise<string> {
  if (cachedFolderId) return cachedFolderId;

  const safeFolderName = escapeDriveQueryValue(FOLDER_NAME);
  const query = encodeURIComponent(
    `name = '${safeFolderName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const res = await fetch(`${DRIVE_API}/files?q=${query}&fields=files(id,name)&pageSize=5`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  handleStatus(res);
  if (!res.ok) throw await readDriveError(res, 'Could not access Google Drive folder');

  const data = (await res.json()) as { files?: Array<{ id: string }> };
  if (data.files && data.files.length > 0) {
    cachedFolderId = data.files[0].id;
    return cachedFolderId;
  }

  const createRes = await fetch(`${DRIVE_API}/files`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  handleStatus(createRes);
  if (!createRes.ok) throw await readDriveError(createRes, 'Could not create Magic Moment folder in Google Drive');

  const created = (await createRes.json()) as { id: string };
  cachedFolderId = created.id;
  return created.id;
}

const textEncoder = new TextEncoder();

/**
 * Google Drive appProperties enforce a strict 124-byte UTF-8 limit for (key + value).
 * Marathi/Devanagari characters use 3 UTF-8 bytes each, so truncate by bytes, never by .length.
 */
function truncPropBytes(key: string, value: string, maxTotalBytes = 118): string {
  const keyBytes = textEncoder.encode(key).length;
  const maxValBytes = Math.max(0, maxTotalBytes - keyBytes);
  if (!value || maxValBytes === 0) return '';

  let usedBytes = 0;
  let result = '';
  for (const ch of value) {
    const chBytes = textEncoder.encode(ch).length;
    if (usedBytes + chBytes > maxValBytes) break;
    usedBytes += chBytes;
    result += ch;
  }
  return result;
}

function buildAppProperties(item: MemoryItem): Record<string, string> {
  const adjStr = JSON.stringify({
    b: item.adjustments?.brightness ?? 100,
    c: item.adjustments?.contrast ?? 100,
    s: item.adjustments?.saturation ?? 100,
    w: item.adjustments?.warmth ?? 0,
    f: item.adjustments?.fade ?? 0,
    v: item.adjustments?.vignette ?? 0,
    g: item.adjustments?.grayscale ?? 0,
  });

  return {
    mmType: 'memory',
    title: truncPropBytes('title', item.title.mr || item.title.en || item.title.hi || 'Magic Moment'),
    story: truncPropBytes('story', item.story.mr || item.story.en || item.story.hi || ''),
    year: truncPropBytes('year', item.year || String(new Date().getFullYear()), 24),
    category: truncPropBytes('category', item.category || 'reunion', 32),
    location: truncPropBytes('location', item.location.mr || item.location.en || item.location.hi || ''),
    friends: truncPropBytes('friends', item.friends.join(', ')),
    isFavorite: item.isFavorite ? '1' : '0',
    approval: truncPropBytes('approval', item.approvalStatus || 'approved', 24),
    mediaType: item.mediaType === 'video' ? 'video' : 'image',
    frame: truncPropBytes('frame', item.frame || 'none', 24),
    presetId: truncPropBytes('presetId', item.adjustments?.presetId || 'original', 40),
    origSize: truncPropBytes('origSize', String(item.originalSize ?? 0), 24),
    compSize: truncPropBytes('compSize', String(item.compressedSize ?? 0), 24),
    rot: truncPropBytes('rot', String((((item.rotation ?? 0) % 360) + 360) % 360), 12),
    adjJson: truncPropBytes('adjJson', adjStr),
  };
}

function parseDriveRecord(file: DriveFileRecord): MemoryItem {
  const props = file.appProperties ?? {};
  const titleVal = sanitizePlainText(props.title, 100) || sanitizeFileName(file.name.replace(/\.[^/.]+$/, ''));
  const storyVal = sanitizePlainText(props.story, 110);
  const locVal = sanitizePlainText(props.location, 90);
  const isVideo = props.mediaType === 'video' || file.mimeType.startsWith('video/');

  const parsedAdj = sanitizeAdjustments(props.adjJson, props.presetId || 'original');

  const validCategories: Array<Exclude<MemoryCategory, 'all'>> = [
    'classroom',
    'picnic',
    'farewell',
    'festivals',
    'reunion',
  ];
  const category = validCategories.includes(props.category as Exclude<MemoryCategory, 'all'>)
    ? (props.category as Exclude<MemoryCategory, 'all'>)
    : 'reunion';

  const cachedUrl = mediaUrlCache.get(file.id);
  const driveThumb = sanitizeDriveThumbnailUrl(file.thumbnailLink);

  return {
    id: `drive-${file.id}`,
    driveFileId: file.id,
    driveThumbnail: driveThumb,
    title: { mr: titleVal, hi: titleVal, en: titleVal },
    story: { mr: storyVal, hi: storyVal, en: storyVal },
    location: { mr: locVal, hi: locVal, en: locVal },
    year: sanitizePlainText(props.year, 12) || (file.createdTime ? file.createdTime.slice(0, 4) : String(new Date().getFullYear())),
    category,
    friends: props.friends
      ? props.friends
          .split(',')
          .map((s) => sanitizePlainText(s, 40))
          .filter(Boolean)
          .slice(0, 20)
      : [],
    imageSrc: cachedUrl || driveThumb || '',
    mediaType: isVideo ? 'video' : 'image',
    mimeType: file.mimeType,
    fileName: sanitizeFileName(file.name),
    originalSize: Math.max(0, Number(props.origSize) || Number(file.size) || 0),
    compressedSize: Math.max(0, Number(props.compSize) || Number(file.size) || 0),
    rotation: [0, 90, 180, 270].includes(Number(props.rot)) ? Number(props.rot) : 0,
    isFavorite: props.isFavorite === '1',
    frame: sanitizeFrameStyle(props.frame),
    adjustments: parsedAdj,
    createdAt: file.createdTime ? new Date(file.createdTime).getTime() : Date.now(),
    isCustom: true,
    approvalStatus: sanitizeApprovalStatus(props.approval, 'approved'),
  };
}

export async function listDriveMemories(token: string): Promise<MemoryItem[]> {
  const folderId = escapeDriveQueryValue(await ensureMagicMomentFolder(token));
  const safeNotesName = escapeDriveQueryValue(NOTES_FILE_NAME);
  const safeFriendsName = escapeDriveQueryValue(FRIENDS_FILE_NAME);
  const query = encodeURIComponent(
    `'${folderId}' in parents and trashed = false and name != '${safeNotesName}' and name != '${safeFriendsName}' and mimeType != 'application/vnd.google-apps.folder'`
  );
  const fields = encodeURIComponent(
    'files(id,name,mimeType,size,createdTime,thumbnailLink,appProperties)'
  );
  const res = await fetch(
    `${DRIVE_API}/files?q=${query}&fields=${fields}&orderBy=createdTime desc&pageSize=100`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  handleStatus(res);
  if (!res.ok) throw await readDriveError(res, 'Failed to load memories from Google Drive');

  const data = (await res.json()) as { files?: DriveFileRecord[] };
  return (data.files ?? [])
    .filter((f) => ALLOWED_IMAGE_MIMES.has(f.mimeType.toLowerCase()) || ALLOWED_VIDEO_MIMES.has(f.mimeType.toLowerCase()))
    .map(parseDriveRecord);
}

export async function fetchDriveMediaBlobUrl(token: string, fileId: string): Promise<string> {
  const safeId = assertValidDriveFileId(fileId);
  const existing = mediaUrlCache.get(fileId);
  if (existing) return existing;

  const res = await fetch(`${DRIVE_API}/files/${safeId}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  handleStatus(res);
  if (!res.ok) throw new Error('Could not download media from Google Drive');

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  mediaUrlCache.set(fileId, url);
  return url;
}

export async function uploadMemoryToDrive(
  token: string,
  item: MemoryItem,
  blob: Blob,
  fileName: string,
  mimeType: string
): Promise<MemoryItem> {
  const rawMime = mimeType.toLowerCase();
  const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  if (!ALLOWED_IMAGE_MIMES.has(normalizedMime) && !ALLOWED_VIDEO_MIMES.has(normalizedMime)) {
    throw new Error('Unsupported file type');
  }
  const safeFileName = sanitizeFileName(fileName);
  const folderId = await ensureMagicMomentFolder(token);
  const metadata = {
    name: safeFileName,
    parents: [folderId],
    mimeType: normalizedMime,
    appProperties: buildAppProperties(item),
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', blob, safeFileName);

  const res = await fetch(
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id,name,mimeType,size,createdTime,thumbnailLink,appProperties`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    }
  );
  handleStatus(res);
  if (!res.ok) {
    throw await readDriveError(res, 'Failed to upload file to Google Drive');
  }

  const uploaded = (await res.json()) as DriveFileRecord;
  await shareDriveFileForViewing(token, uploaded.id);

  const localUrl = URL.createObjectURL(blob);
  mediaUrlCache.set(uploaded.id, localUrl);

  const hydrated = parseDriveRecord(uploaded);
  return {
    ...hydrated,
    driveThumbnail: getSharedDriveImageUrl(uploaded.id),
    imageSrc: localUrl,
    originalSize: item.originalSize ?? blob.size,
    compressedSize: blob.size,
    title: item.title,
    story: item.story,
    location: item.location,
  };
}

export async function updateDriveMemoryMetadata(
  token: string,
  item: MemoryItem
): Promise<void> {
  if (!item.driveFileId) return;
  const safeId = assertValidDriveFileId(item.driveFileId);
  const res = await fetch(`${DRIVE_API}/files/${safeId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      appProperties: buildAppProperties(item),
    }),
  });
  handleStatus(res);
  if (!res.ok) throw new Error('Failed to update memory on Google Drive');
}

export async function deleteDriveMemory(token: string, fileId: string): Promise<void> {
  const safeId = assertValidDriveFileId(fileId);
  const res = await fetch(`${DRIVE_API}/files/${safeId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  handleStatus(res);
  if (!res.ok && res.status !== 404) {
    throw new Error('Failed to delete file from Google Drive');
  }
  const cached = mediaUrlCache.get(fileId);
  if (cached) {
    URL.revokeObjectURL(cached);
    mediaUrlCache.delete(fileId);
  }
}

export async function loadDriveNotes(token: string): Promise<FriendshipNote[]> {
  const folderId = escapeDriveQueryValue(await ensureMagicMomentFolder(token));
  const safeNotesName = escapeDriveQueryValue(NOTES_FILE_NAME);
  const query = encodeURIComponent(
    `'${folderId}' in parents and name = '${safeNotesName}' and trashed = false`
  );
  const res = await fetch(`${DRIVE_API}/files?q=${query}&fields=files(id,name)&pageSize=1`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  handleStatus(res);
  if (!res.ok) return [];

  const data = (await res.json()) as { files?: Array<{ id: string }> };
  const fileId = data.files?.[0]?.id;
  if (!fileId) return [];

  const safeId = assertValidDriveFileId(fileId);
  const mediaRes = await fetch(`${DRIVE_API}/files/${safeId}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  handleStatus(mediaRes);
  if (!mediaRes.ok) return [];

  try {
    const parsed = await mediaRes.json();
    return sanitizeImportedNotes(parsed);
  } catch {
    return [];
  }
}

export async function saveDriveNotes(token: string, notes: FriendshipNote[]): Promise<void> {
  const folderId = await ensureMagicMomentFolder(token);
  const safeNotesName = escapeDriveQueryValue(NOTES_FILE_NAME);
  const query = encodeURIComponent(
    `'${escapeDriveQueryValue(folderId)}' in parents and name = '${safeNotesName}' and trashed = false`
  );
  const listRes = await fetch(`${DRIVE_API}/files?q=${query}&fields=files(id)&pageSize=1`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  handleStatus(listRes);
  const listData = (await listRes.json()) as { files?: Array<{ id: string }> };
  const existingId = listData.files?.[0]?.id;

  const cleanNotes = sanitizeImportedNotes(notes);
  const contentBlob = new Blob([JSON.stringify(cleanNotes, null, 2)], { type: 'application/json' });

  if (existingId) {
    const safeId = assertValidDriveFileId(existingId);
    const patchRes = await fetch(`${DRIVE_UPLOAD_API}/files/${safeId}?uploadType=media`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: contentBlob,
    });
    handleStatus(patchRes);
    return;
  }

  const form = new FormData();
  form.append(
    'metadata',
    new Blob(
      [JSON.stringify({ name: NOTES_FILE_NAME, parents: [folderId], mimeType: 'application/json' })],
      { type: 'application/json' }
    )
  );
  form.append('file', contentBlob, NOTES_FILE_NAME);

  const createRes = await fetch(`${DRIVE_UPLOAD_API}/files?uploadType=multipart`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  handleStatus(createRes);
}

export async function loadDriveFriends(token: string): Promise<FriendContact[]> {
  const folderId = escapeDriveQueryValue(await ensureMagicMomentFolder(token));
  const safeName = escapeDriveQueryValue(FRIENDS_FILE_NAME);
  const query = encodeURIComponent(
    `'${folderId}' in parents and name = '${safeName}' and trashed = false`
  );
  const res = await fetch(`${DRIVE_API}/files?q=${query}&fields=files(id,name)&pageSize=1`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  handleStatus(res);
  if (!res.ok) return [];

  const data = (await res.json()) as { files?: Array<{ id: string }> };
  const fileId = data.files?.[0]?.id;
  if (!fileId) return [];

  const safeId = assertValidDriveFileId(fileId);
  const mediaRes = await fetch(`${DRIVE_API}/files/${safeId}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  handleStatus(mediaRes);
  if (!mediaRes.ok) return [];

  try {
    const parsed = await mediaRes.json();
    return sanitizeImportedFriends(parsed);
  } catch {
    return [];
  }
}

export async function saveDriveFriends(token: string, friends: FriendContact[]): Promise<void> {
  const folderId = await ensureMagicMomentFolder(token);
  const safeName = escapeDriveQueryValue(FRIENDS_FILE_NAME);
  const query = encodeURIComponent(
    `'${escapeDriveQueryValue(folderId)}' in parents and name = '${safeName}' and trashed = false`
  );
  const listRes = await fetch(`${DRIVE_API}/files?q=${query}&fields=files(id)&pageSize=1`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  handleStatus(listRes);
  const listData = (await listRes.json()) as { files?: Array<{ id: string }> };
  const existingId = listData.files?.[0]?.id;

  const cleanFriends = sanitizeImportedFriends(friends);
  const contentBlob = new Blob([JSON.stringify(cleanFriends, null, 2)], { type: 'application/json' });

  if (existingId) {
    const safeId = assertValidDriveFileId(existingId);
    const patchRes = await fetch(`${DRIVE_UPLOAD_API}/files/${safeId}?uploadType=media`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: contentBlob,
    });
    handleStatus(patchRes);
    return;
  }

  const form = new FormData();
  form.append(
    'metadata',
    new Blob(
      [JSON.stringify({ name: FRIENDS_FILE_NAME, parents: [folderId], mimeType: 'application/json' })],
      { type: 'application/json' }
    )
  );
  form.append('file', contentBlob, FRIENDS_FILE_NAME);

  const createRes = await fetch(`${DRIVE_UPLOAD_API}/files?uploadType=multipart`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  handleStatus(createRes);
}


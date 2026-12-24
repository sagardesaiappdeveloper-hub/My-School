import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_ADJUSTMENTS, type ApprovalStatus, type FriendContact, type FriendshipNote, type MemoryItem, type PhoneVisibility } from '../types';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { getSharedDriveImageUrl, shareDriveFileForViewing } from './googleDrive';
import {
  isValidDriveFileId,
  sanitizeApprovalStatus,
  sanitizeBirthDate,
  sanitizeFileName,
  sanitizeFrameStyle,
  sanitizePhoneDigits,
  sanitizePlainText,
} from './security';

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function makeSafeDocId(raw: string, prefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 110);
  if (cleaned && SAFE_ID_RE.test(cleaned)) return cleaned;
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return Date.now();
}

function clampAdj(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function normalizeRotation(val: unknown): 0 | 90 | 180 | 270 {
  const n = Number(val);
  return n === 90 || n === 180 || n === 270 ? n : 0;
}

function buildLocalizedMap(
  input: { mr?: string; hi?: string; en?: string } | undefined,
  maxLen: number,
  fallback = ''
) {
  const mrRaw = sanitizePlainText(input?.mr, maxLen);
  const hiRaw = sanitizePlainText(input?.hi, maxLen);
  const enRaw = sanitizePlainText(input?.en, maxLen);
  const f = sanitizePlainText(mrRaw || hiRaw || enRaw || fallback, maxLen);
  return {
    mr: mrRaw || f,
    hi: hiRaw || f,
    en: enRaw || f,
  };
}

function buildAdjustmentsMap(adj: MemoryItem['adjustments'] | undefined) {
  const d = adj ?? DEFAULT_ADJUSTMENTS;
  return {
    brightness: clampAdj(d.brightness, 0, 200, 100),
    contrast: clampAdj(d.contrast, 0, 200, 100),
    saturation: clampAdj(d.saturation, 0, 200, 100),
    warmth: clampAdj(d.warmth, 0, 100, 0),
    fade: clampAdj(d.fade, 0, 100, 0),
    vignette: clampAdj(d.vignette, 0, 100, 0),
    grayscale: clampAdj(d.grayscale, 0, 100, 0),
    presetId: sanitizePlainText(d.presetId || 'original', 40) || 'original',
  };
}

function parseMemoryDoc(id: string, data: Record<string, unknown>): MemoryItem {
  const driveFileId = typeof data.driveFileId === 'string' && isValidDriveFileId(data.driveFileId)
    ? data.driveFileId
    : '';
  const sharedThumb = driveFileId ? getSharedDriveImageUrl(driveFileId) : '';
  const rawThumb = typeof data.driveThumbnail === 'string' ? data.driveThumbnail : '';
  const titleMap = (data.title as { mr?: string; hi?: string; en?: string }) ?? {};
  const storyMap = (data.story as { mr?: string; hi?: string; en?: string }) ?? {};
  const locMap = (data.location as { mr?: string; hi?: string; en?: string }) ?? {};
  const adjRaw = (data.adjustments as MemoryItem['adjustments']) ?? DEFAULT_ADJUSTMENTS;

  return {
    id,
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined,
    driveFileId: driveFileId || undefined,
    driveThumbnail: rawThumb || sharedThumb || undefined,
    imageSrc: sharedThumb || rawThumb || '',
    title: buildLocalizedMap(titleMap, 150, 'Magic Moment'),
    story: buildLocalizedMap(storyMap, 1200, ''),
    location: buildLocalizedMap(locMap, 150, ''),
    year: sanitizePlainText(data.year, 12) || String(new Date().getFullYear()),
    category: (['classroom', 'picnic', 'farewell', 'festivals', 'reunion'].includes(String(data.category))
      ? data.category
      : 'reunion') as MemoryItem['category'],
    friends: Array.isArray(data.friends)
      ? data.friends.map((x) => sanitizePlainText(x, 80)).filter(Boolean).slice(0, 30)
      : [],
    mediaType: data.mediaType === 'video' ? 'video' : 'image',
    mimeType: typeof data.mimeType === 'string' ? data.mimeType : undefined,
    fileName: sanitizeFileName(typeof data.fileName === 'string' ? data.fileName : 'memory'),
    originalSize: typeof data.originalSize === 'number' ? Math.max(0, data.originalSize) : 0,
    compressedSize: typeof data.compressedSize === 'number' ? Math.max(0, data.compressedSize) : 0,
    rotation: normalizeRotation(data.rotation),
    isFavorite: Boolean(data.isFavorite),
    frame: sanitizeFrameStyle(typeof data.frame === 'string' ? data.frame : 'none'),
    adjustments: buildAdjustmentsMap(adjRaw),
    approvalStatus: sanitizeApprovalStatus(data.approvalStatus, 'approved'),
    createdAt: toMillis(data.createdAt),
    isCustom: true,
  };
}

export async function fetchSharedMemories(isAdmin: boolean, uid: string): Promise<MemoryItem[]> {
  if (!uid) return [];
  const path = 'memories';
  try {
    if (isAdmin) {
      const snap = await getDocs(query(collection(db, path), limit(200)));
      return snap.docs
        .map((d) => parseMemoryDoc(d.id, d.data()))
        .sort((a, b) => b.createdAt - a.createdAt);
    }

    const [approvedSnap, ownSnap] = await Promise.all([
      getDocs(query(collection(db, path), where('approvalStatus', '==', 'approved'), limit(200))),
      getDocs(query(collection(db, path), where('ownerUid', '==', uid), limit(100))),
    ]);

    const byId = new Map<string, MemoryItem>();
    approvedSnap.docs.forEach((d) => byId.set(d.id, parseMemoryDoc(d.id, d.data())));
    ownSnap.docs.forEach((d) => {
      if (!byId.has(d.id)) byId.set(d.id, parseMemoryDoc(d.id, d.data()));
    });
    return Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSharedMemory(item: MemoryItem, isAdmin: boolean): Promise<MemoryItem> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Not signed in');
  if (!item.driveFileId || !isValidDriveFileId(item.driveFileId)) {
    throw new Error('Missing valid Google Drive file ID');
  }
  const safeId = makeSafeDocId(item.id || `drive-${item.driveFileId}`, 'mem');
  const status: ApprovalStatus = isAdmin ? (item.approvalStatus || 'approved') : 'pending';
  const driveThumbnail = getSharedDriveImageUrl(item.driveFileId);
  const path = `memories/${safeId}`;

  const payload = {
    id: safeId,
    ownerUid: uid,
    driveFileId: item.driveFileId,
    driveThumbnail: driveThumbnail.slice(0, 1024),
    title: buildLocalizedMap(item.title, 150, 'Magic Moment'),
    story: buildLocalizedMap(item.story, 1200, ''),
    location: buildLocalizedMap(item.location, 150, ''),
    year: sanitizePlainText(item.year, 12) || String(new Date().getFullYear()),
    category: ['classroom', 'picnic', 'farewell', 'festivals', 'reunion'].includes(item.category)
      ? item.category
      : 'reunion',
    friends: (item.friends || []).map((f) => sanitizePlainText(f, 80)).filter(Boolean).slice(0, 30),
    mediaType: item.mediaType === 'video' ? 'video' : 'image',
    mimeType: sanitizePlainText(item.mimeType || (item.mediaType === 'video' ? 'video/mp4' : 'image/jpeg'), 80),
    fileName: sanitizeFileName(item.fileName || 'memory').slice(0, 180),
    originalSize: Math.max(0, Math.round(item.originalSize ?? 0)),
    compressedSize: Math.max(0, Math.round(item.compressedSize ?? 0)),
    rotation: normalizeRotation(item.rotation),
    isFavorite: Boolean(item.isFavorite),
    frame: sanitizeFrameStyle(item.frame),
    adjustments: buildAdjustmentsMap(item.adjustments),
    approvalStatus: status,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'memories', safeId), payload);
    return {
      ...item,
      id: safeId,
      ownerUid: uid,
      driveThumbnail,
      approvalStatus: status,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSharedMemory(item: MemoryItem, isAdmin: boolean): Promise<void> {
  const safeId = makeSafeDocId(item.id, 'mem');
  const path = `memories/${safeId}`;
  const patch: Record<string, unknown> = {
    title: buildLocalizedMap(item.title, 150, 'Magic Moment'),
    story: buildLocalizedMap(item.story, 1200, ''),
    location: buildLocalizedMap(item.location, 150, ''),
    year: sanitizePlainText(item.year, 12) || String(new Date().getFullYear()),
    category: ['classroom', 'picnic', 'farewell', 'festivals', 'reunion'].includes(item.category)
      ? item.category
      : 'reunion',
    friends: (item.friends || []).map((f) => sanitizePlainText(f, 80)).filter(Boolean).slice(0, 30),
    frame: sanitizeFrameStyle(item.frame),
    adjustments: buildAdjustmentsMap(item.adjustments),
    rotation: normalizeRotation(item.rotation),
    isFavorite: Boolean(item.isFavorite),
    updatedAt: serverTimestamp(),
  };
  if (isAdmin) {
    patch.approvalStatus = sanitizeApprovalStatus(item.approvalStatus, 'approved');
  }
  try {
    await updateDoc(doc(db, 'memories', safeId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSharedMemory(memoryId: string): Promise<void> {
  const safeId = makeSafeDocId(memoryId, 'mem');
  const path = `memories/${safeId}`;
  try {
    await deleteDoc(doc(db, 'memories', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function parseNoteDoc(id: string, data: Record<string, unknown>): FriendshipNote {
  const msgMap = (data.message as { mr?: string; hi?: string; en?: string }) ?? {};
  return {
    id,
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined,
    author: sanitizePlainText(data.author, 100) || 'Friend',
    batch: sanitizePlainText(data.batch, 50) || 'Friends',
    message: buildLocalizedMap(msgMap, 1000, ''),
    approvalStatus: sanitizeApprovalStatus(data.approvalStatus, 'approved'),
    createdAt: toMillis(data.createdAt),
    isCustom: true,
  };
}

export async function fetchSharedNotes(isAdmin: boolean, uid: string): Promise<FriendshipNote[]> {
  if (!uid) return [];
  const path = 'notes';
  try {
    if (isAdmin) {
      const snap = await getDocs(query(collection(db, path), limit(200)));
      return snap.docs
        .map((d) => parseNoteDoc(d.id, d.data()))
        .sort((a, b) => b.createdAt - a.createdAt);
    }

    const [approvedSnap, ownSnap] = await Promise.all([
      getDocs(query(collection(db, path), where('approvalStatus', '==', 'approved'), limit(200))),
      getDocs(query(collection(db, path), where('ownerUid', '==', uid), limit(100))),
    ]);

    const byId = new Map<string, FriendshipNote>();
    approvedSnap.docs.forEach((d) => byId.set(d.id, parseNoteDoc(d.id, d.data())));
    ownSnap.docs.forEach((d) => {
      if (!byId.has(d.id)) byId.set(d.id, parseNoteDoc(d.id, d.data()));
    });
    return Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSharedNote(note: FriendshipNote, isAdmin: boolean): Promise<FriendshipNote> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Not signed in');
  const safeId = makeSafeDocId(note.id, 'note');
  const status: ApprovalStatus = isAdmin ? (note.approvalStatus || 'approved') : 'pending';
  const path = `notes/${safeId}`;
  try {
    await setDoc(doc(db, 'notes', safeId), {
      id: safeId,
      ownerUid: uid,
      author: sanitizePlainText(note.author, 100) || 'Friend',
      batch: sanitizePlainText(note.batch, 50) || 'Friends',
      message: buildLocalizedMap(note.message, 1000, ''),
      approvalStatus: status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...note, id: safeId, ownerUid: uid, approvalStatus: status };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSharedNoteApproval(noteId: string, status: ApprovalStatus): Promise<void> {
  const safeId = makeSafeDocId(noteId, 'note');
  const path = `notes/${safeId}`;
  try {
    await updateDoc(doc(db, 'notes', safeId), {
      approvalStatus: status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSharedNote(noteId: string): Promise<void> {
  const safeId = makeSafeDocId(noteId, 'note');
  const path = `notes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'notes', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

async function fetchFriendPhoneSafe(
  friendId: string,
  canRead: boolean
): Promise<string> {
  if (!canRead) return '';
  try {
    const snap = await getDoc(doc(db, 'friends', friendId, 'private', 'contact'));
    if (!snap.exists()) return '';
    return sanitizePhoneDigits(snap.data().phone);
  } catch {
    return '';
  }
}

export async function fetchSharedFriends(isAdmin: boolean, uid: string): Promise<FriendContact[]> {
  if (!uid) return [];
  const path = 'friends';
  try {
    const rawDocs = isAdmin
      ? (await getDocs(query(collection(db, path), limit(250)))).docs
      : (() => {
          return Promise.all([
            getDocs(query(collection(db, path), where('approvalStatus', '==', 'approved'), limit(250))),
            getDocs(query(collection(db, path), where('ownerUid', '==', uid), limit(100))),
          ]).then(([a, o]) => {
            const map = new Map(a.docs.map((d) => [d.id, d]));
            o.docs.forEach((d) => {
              if (!map.has(d.id)) map.set(d.id, d);
            });
            return Array.from(map.values());
          });
        })();

    const docs = await rawDocs;
    const contacts = await Promise.all(
      docs.map(async (d) => {
        const data = d.data();
        const approvalStatus = sanitizeApprovalStatus(data.approvalStatus, 'approved');
        const hideMyPhone = Boolean(data.hideMyPhone);
        const ownerUid = typeof data.ownerUid === 'string' ? data.ownerUid : undefined;
        const hasPhone = Boolean(data.hasPhone);
        const rawVis = data.phoneVisibility;
        const phoneVisibility: PhoneVisibility =
          rawVis === 'all' || rawVis === 'admin_only' || rawVis === 'selected' || rawVis === 'none'
            ? rawVis
            : hideMyPhone
              ? 'admin_only'
              : 'all';
        const allowedViewerUids = Array.isArray(data.allowedViewerUids)
          ? data.allowedViewerUids.filter((x): x is string => typeof x === 'string').slice(0, 50)
          : [];
        const canReadPhone =
          hasPhone &&
          phoneVisibility !== 'none' &&
          (isAdmin ||
            ownerUid === uid ||
            (approvalStatus === 'approved' &&
              (phoneVisibility === 'all' ||
                (phoneVisibility === 'selected' && allowedViewerUids.includes(uid)))));
        const phone = await fetchFriendPhoneSafe(d.id, canReadPhone);

        return {
          id: d.id,
          ownerUid,
          name: sanitizePlainText(data.name, 120) || 'Friend',
          phone,
          village: sanitizePlainText(data.village, 100),
          currentLocation: sanitizePlainText(data.currentLocation, 120),
          school: sanitizePlainText(data.school, 120),
          isBlocked: Boolean(data.isBlocked),
          canViewOthersPhones: data.canViewOthersPhones === undefined ? true : Boolean(data.canViewOthersPhones),
          hideMyPhone: phoneVisibility !== 'all',
          phoneVisibility,
          allowedViewerUids,
          birthDate: sanitizeBirthDate(data.birthDate),
          approvalStatus,
          createdAt: toMillis(data.createdAt),
        } satisfies FriendContact;
      })
    );

    return contacts.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSharedFriendsBatch(
  incoming: FriendContact[],
  isAdmin: boolean
): Promise<FriendContact[]> {
  const uid = auth.currentUser?.uid;
  if (!uid || incoming.length === 0) return [];
  const created: FriendContact[] = [];

  for (let i = 0; i < incoming.length; i += 200) {
    const chunk = incoming.slice(i, i + 200);
    const batch = writeBatch(db);
    chunk.forEach((f) => {
      const safeId = makeSafeDocId(f.id, 'friend');
      const cleanPhone = sanitizePhoneDigits(f.phone).slice(0, 20);
      const status: ApprovalStatus = isAdmin ? (f.approvalStatus || 'approved') : 'pending';
      const friendRef = doc(db, 'friends', safeId);
      const privateRef = doc(db, 'friends', safeId, 'private', 'contact');

      const rawVis = f.phoneVisibility;
      const phoneVisibility: PhoneVisibility =
        rawVis === 'all' || rawVis === 'admin_only' || rawVis === 'none' || (isAdmin && rawVis === 'selected')
          ? rawVis
          : f.hideMyPhone
            ? 'admin_only'
            : 'all';
      const allowedViewerUids =
        isAdmin && Array.isArray(f.allowedViewerUids)
          ? f.allowedViewerUids.filter((x): x is string => typeof x === 'string' && x.length <= 128).slice(0, 50)
          : [];

      batch.set(friendRef, {
        id: safeId,
        ownerUid: uid,
        name: sanitizePlainText(f.name, 120) || cleanPhone || 'Friend',
        village: sanitizePlainText(f.village, 100),
        currentLocation: sanitizePlainText(f.currentLocation, 120),
        school: sanitizePlainText(f.school, 120),
        isBlocked: isAdmin ? Boolean(f.isBlocked) : false,
        canViewOthersPhones: isAdmin ? Boolean(f.canViewOthersPhones) : true,
        hideMyPhone: phoneVisibility !== 'all',
        phoneVisibility,
        allowedViewerUids,
        birthDate: sanitizeBirthDate(f.birthDate),
        hasPhone: cleanPhone.length > 0,
        approvalStatus: status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (cleanPhone.length > 0) {
        batch.set(privateRef, {
          ownerUid: uid,
          phone: cleanPhone,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      created.push({
        ...f,
        id: safeId,
        ownerUid: uid,
        phone: cleanPhone,
        birthDate: sanitizeBirthDate(f.birthDate),
        approvalStatus: status,
      });
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'friends');
    }
  }
  return created;
}

export async function updateSharedFriend(contact: FriendContact): Promise<void> {
  const safeId = makeSafeDocId(contact.id, 'friend');
  const cleanPhone = sanitizePhoneDigits(contact.phone).slice(0, 20);
  const batch = writeBatch(db);
  const friendRef = doc(db, 'friends', safeId);
  const privateRef = doc(db, 'friends', safeId, 'private', 'contact');

  const rawVis = contact.phoneVisibility;
  const phoneVisibility: PhoneVisibility =
    rawVis === 'all' || rawVis === 'admin_only' || rawVis === 'selected' || rawVis === 'none'
      ? rawVis
      : contact.hideMyPhone
        ? 'admin_only'
        : 'all';
  const allowedViewerUids = Array.isArray(contact.allowedViewerUids)
    ? contact.allowedViewerUids.filter((x): x is string => typeof x === 'string' && x.length <= 128).slice(0, 50)
    : [];

  batch.update(friendRef, {
    name: sanitizePlainText(contact.name, 120) || cleanPhone || 'Friend',
    village: sanitizePlainText(contact.village, 100),
    currentLocation: sanitizePlainText(contact.currentLocation, 120),
    school: sanitizePlainText(contact.school, 120),
    isBlocked: Boolean(contact.isBlocked),
    canViewOthersPhones: Boolean(contact.canViewOthersPhones),
    hideMyPhone: phoneVisibility !== 'all',
    phoneVisibility,
    allowedViewerUids,
    birthDate: sanitizeBirthDate(contact.birthDate),
    hasPhone: cleanPhone.length > 0,
    approvalStatus: sanitizeApprovalStatus(contact.approvalStatus, 'approved'),
    updatedAt: serverTimestamp(),
  });

  try {
    const existingPriv = await getDoc(privateRef);
    if (cleanPhone.length > 0) {
      if (existingPriv.exists()) {
        batch.update(privateRef, {
          phone: cleanPhone,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(privateRef, {
          ownerUid: contact.ownerUid || auth.currentUser?.uid || '',
          phone: cleanPhone,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } else if (existingPriv.exists()) {
      batch.delete(privateRef);
    }
  } catch {
    // ignore if unreadable
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `friends/${safeId}`);
  }
}

export async function deleteSharedFriend(friendId: string): Promise<void> {
  const safeId = makeSafeDocId(friendId, 'friend');
  const batch = writeBatch(db);
  batch.delete(doc(db, 'friends', safeId, 'private', 'contact'));
  batch.delete(doc(db, 'friends', safeId));
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `friends/${safeId}`);
  }
}

export async function fetchAppSettings(): Promise<{ requireApproval: boolean }> {
  const path = 'settings/app';
  try {
    const snap = await getDoc(doc(db, 'settings', 'app'));
    if (snap.exists() && typeof snap.data().requireApproval === 'boolean') {
      return { requireApproval: snap.data().requireApproval };
    }
    return { requireApproval: true };
  } catch {
    return { requireApproval: true };
  }
}

export async function saveRequireApprovalSetting(requireApproval: boolean): Promise<void> {
  const path = 'settings/app';
  try {
    await setDoc(doc(db, 'settings', 'app'), {
      requireApproval,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * One-way migration helper for the Admin: shares any existing Google Drive memories
 * with link-reader permission and registers missing memories/notes/friends into shared Firestore.
 */
export async function syncAdminDriveToShared(
  token: string,
  driveMemories: MemoryItem[],
  existingSharedMemories: MemoryItem[],
  driveNotes: FriendshipNote[],
  existingSharedNotes: FriendshipNote[],
  driveFriends: FriendContact[],
  existingSharedFriends: FriendContact[]
): Promise<number> {
  let syncedCount = 0;
  const knownDriveIds = new Set(existingSharedMemories.map((m) => m.driveFileId).filter(Boolean));
  const missingMemories = driveMemories.filter((m) => m.driveFileId && !knownDriveIds.has(m.driveFileId));

  for (const mem of missingMemories) {
    if (!mem.driveFileId) continue;
    try {
      await shareDriveFileForViewing(token, mem.driveFileId);
      await createSharedMemory({ ...mem, approvalStatus: 'approved' }, true);
      syncedCount++;
    } catch {
      // continue syncing remaining items
    }
  }

  const knownNoteIds = new Set(existingSharedNotes.map((n) => n.id));
  const missingNotes = driveNotes.filter((n) => !knownNoteIds.has(makeSafeDocId(n.id, 'note')));
  for (const note of missingNotes) {
    try {
      await createSharedNote({ ...note, approvalStatus: 'approved' }, true);
      syncedCount++;
    } catch {
      // continue
    }
  }

  const knownFriendIds = new Set(existingSharedFriends.map((f) => f.id));
  const missingFriends = driveFriends
    .filter((f) => !knownFriendIds.has(makeSafeDocId(f.id, 'friend')))
    .map((f) => ({ ...f, approvalStatus: 'approved' as const }));
  if (missingFriends.length > 0) {
    try {
      await createSharedFriendsBatch(missingFriends, true);
      syncedCount += missingFriends.length;
    } catch {
      // continue
    }
  }

  return syncedCount;
}

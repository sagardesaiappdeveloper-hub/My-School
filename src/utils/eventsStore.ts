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
import type {
  ApprovalStatus,
  EventType,
  FamilyEvent,
  InviteeRecord,
  MemberProfile,
  PhoneVisibility,
} from '../types';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { sanitizePhoneDigits, sanitizePlainText } from './security';

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_EVENT_TYPES = new Set<EventType>([
  'birthday',
  'wedding',
  'anniversary',
  'puja',
  'vastushanti',
  'naamkaran',
  'munj',
  'sakharpuda',
  'gruhpravesh',
  'other',
]);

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

function sanitizeEventType(raw: unknown): EventType {
  return VALID_EVENT_TYPES.has(raw as EventType) ? (raw as EventType) : 'other';
}

function sanitizeApproval(raw: unknown, fallback: ApprovalStatus = 'pending'): ApprovalStatus {
  if (raw === 'pending' || raw === 'approved' || raw === 'rejected') return raw;
  return fallback;
}

/* ==================== MEMBERS (block / post / stats / selected viewers) ==================== */

export async function upsertMyMemberProfile(
  uid: string,
  displayName: string,
  email: string,
  isBootstrappedAdmin: boolean
): Promise<MemberProfile | null> {
  if (!uid) return null;
  const ref = doc(db, 'members', uid);
  const path = `members/${uid}`;
  try {
    const snap = await getDoc(ref);
    const cleanName = sanitizePlainText(displayName || email.split('@')[0] || 'Member', 120);
    const cleanEmail = sanitizePlainText(email, 160).toLowerCase();

    if (!snap.exists()) {
      const role: 'admin' | 'member' = isBootstrappedAdmin ? 'admin' : 'member';
      await setDoc(ref, {
        uid,
        displayName: cleanName,
        email: cleanEmail,
        isBlocked: false,
        canPost: true,
        role,
        createdAt: serverTimestamp(),
        lastActiveAt: serverTimestamp(),
      });
      return {
        uid,
        displayName: cleanName,
        email: cleanEmail,
        isBlocked: false,
        canPost: true,
        role,
        createdAt: Date.now(),
        lastActiveAt: Date.now(),
      };
    }

    const d = snap.data();
    await updateDoc(ref, {
      displayName: cleanName || String(d.displayName || 'Member'),
      lastActiveAt: serverTimestamp(),
    });

    return {
      uid,
      displayName: cleanName || String(d.displayName || 'Member'),
      email: String(d.email || cleanEmail),
      isBlocked: Boolean(d.isBlocked),
      canPost: d.canPost === undefined ? true : Boolean(d.canPost),
      role: d.role === 'admin' ? 'admin' : 'member',
      createdAt: toMillis(d.createdAt),
      lastActiveAt: Date.now(),
    };
  } catch {
    return null;
  }
}

export async function fetchAllMembers(isAdmin: boolean): Promise<MemberProfile[]> {
  if (!isAdmin) return [];
  const path = 'members';
  try {
    const snap = await getDocs(query(collection(db, path), limit(300)));
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          uid: docSnap.id,
          displayName: sanitizePlainText(d.displayName, 120) || 'Member',
          email: sanitizePlainText(d.email, 160),
          isBlocked: Boolean(d.isBlocked),
          canPost: d.canPost === undefined ? true : Boolean(d.canPost),
          role: (d.role === 'admin' ? 'admin' : 'member') as 'admin' | 'member',
          createdAt: toMillis(d.createdAt),
          lastActiveAt: toMillis(d.lastActiveAt),
        } satisfies MemberProfile;
      })
      .sort((a, b) => b.lastActiveAt - a.lastActiveAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateMemberAccess(
  uid: string,
  patch: { isBlocked: boolean; canPost: boolean }
): Promise<void> {
  const path = `members/${uid}`;
  try {
    await updateDoc(doc(db, 'members', uid), {
      isBlocked: Boolean(patch.isBlocked),
      canPost: Boolean(patch.canPost),
      lastActiveAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/* ==================== FRIEND PHONE VISIBILITY HELPERS ==================== */

export async function updateMyFriendPhonePrivacy(
  friendId: string,
  visibility: PhoneVisibility
): Promise<void> {
  const safeId = makeSafeDocId(friendId, 'friend');
  const allowed: PhoneVisibility = visibility === 'all' || visibility === 'none' ? visibility : 'admin_only';
  const path = `friends/${safeId}`;
  try {
    await updateDoc(doc(db, 'friends', safeId), {
      phoneVisibility: allowed,
      hideMyPhone: allowed !== 'all',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/* ==================== FAMILY EVENTS ==================== */

function parseEventDoc(id: string, d: Record<string, unknown>): FamilyEvent {
  return {
    id,
    ownerUid: typeof d.ownerUid === 'string' ? d.ownerUid : '',
    ownerEmail: typeof d.ownerEmail === 'string' ? d.ownerEmail : undefined,
    eventType: sanitizeEventType(d.eventType),
    hostName: sanitizePlainText(d.hostName, 120) || 'कुटुंब',
    honoreeName: sanitizePlainText(d.honoreeName, 180),
    eventDate: sanitizePlainText(d.eventDate, 12),
    eventDay: sanitizePlainText(d.eventDay, 30),
    eventTime: sanitizePlainText(d.eventTime, 60),
    venue: sanitizePlainText(d.venue, 180),
    fullAddress: sanitizePlainText(d.fullAddress, 400),
    inviterName: sanitizePlainText(d.inviterName, 150),
    contactPhone: sanitizePhoneDigits(d.contactPhone).slice(0, 20),
    specialInfo: sanitizePlainText(d.specialInfo, 1000),
    cardTitle: sanitizePlainText(d.cardTitle, 150),
    cardBlessing: sanitizePlainText(d.cardBlessing, 200),
    cardTheme: sanitizePlainText(d.cardTheme, 40) || 'traditional',
    photoDriveFileId: typeof d.photoDriveFileId === 'string' ? d.photoDriveFileId : undefined,
    photoUrl: typeof d.photoUrl === 'string' ? d.photoUrl : undefined,
    approvalStatus: sanitizeApproval(d.approvalStatus, 'pending'),
    rejectionReason: sanitizePlainText(d.rejectionReason, 400),
    guestCount: typeof d.guestCount === 'number' && Number.isFinite(d.guestCount) ? Math.max(0, Math.round(d.guestCount)) : 0,
    createdAt: toMillis(d.createdAt),
    updatedAt: toMillis(d.updatedAt),
  };
}

export async function fetchSharedEvents(isAdmin: boolean, uid: string): Promise<FamilyEvent[]> {
  if (!uid) return [];
  const path = 'events';
  try {
    if (isAdmin) {
      const snap = await getDocs(query(collection(db, path), limit(250)));
      return snap.docs
        .map((d) => parseEventDoc(d.id, d.data()))
        .sort((a, b) => (a.eventDate || '9999').localeCompare(b.eventDate || '9999'));
    }

    const [approvedSnap, ownSnap] = await Promise.all([
      getDocs(query(collection(db, path), where('approvalStatus', '==', 'approved'), limit(200))),
      getDocs(query(collection(db, path), where('ownerUid', '==', uid), limit(100))),
    ]);

    const byId = new Map<string, FamilyEvent>();
    approvedSnap.docs.forEach((d) => byId.set(d.id, parseEventDoc(d.id, d.data())));
    ownSnap.docs.forEach((d) => {
      if (!byId.has(d.id)) byId.set(d.id, parseEventDoc(d.id, d.data()));
    });
    return Array.from(byId.values()).sort((a, b) => (a.eventDate || '9999').localeCompare(b.eventDate || '9999'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSharedEvent(
  draft: Omit<FamilyEvent, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt' | 'approvalStatus' | 'rejectionReason' | 'guestCount'>,
  isAdmin: boolean
): Promise<FamilyEvent> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');
  const safeId = makeSafeDocId(`evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, 'evt');
  const status: ApprovalStatus = isAdmin ? 'approved' : 'pending';
  const path = `events/${safeId}`;

  const payload: Record<string, unknown> = {
    id: safeId,
    ownerUid: user.uid,
    ownerEmail: sanitizePlainText(user.email || '', 160),
    eventType: sanitizeEventType(draft.eventType),
    hostName: sanitizePlainText(draft.hostName, 120) || 'कुटुंब',
    honoreeName: sanitizePlainText(draft.honoreeName, 180),
    eventDate: sanitizePlainText(draft.eventDate, 12),
    eventDay: sanitizePlainText(draft.eventDay, 30),
    eventTime: sanitizePlainText(draft.eventTime, 60),
    venue: sanitizePlainText(draft.venue, 180),
    fullAddress: sanitizePlainText(draft.fullAddress, 400),
    inviterName: sanitizePlainText(draft.inviterName, 150),
    contactPhone: sanitizePhoneDigits(draft.contactPhone).slice(0, 20),
    specialInfo: sanitizePlainText(draft.specialInfo, 1000),
    cardTitle: sanitizePlainText(draft.cardTitle, 150),
    cardBlessing: sanitizePlainText(draft.cardBlessing, 200),
    cardTheme: sanitizePlainText(draft.cardTheme, 40) || 'traditional',
    approvalStatus: status,
    rejectionReason: '',
    guestCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (draft.photoDriveFileId) {
    payload.photoDriveFileId = sanitizePlainText(draft.photoDriveFileId, 128);
  }
  if (draft.photoUrl && /^https:\/\//i.test(draft.photoUrl)) {
    payload.photoUrl = draft.photoUrl.slice(0, 1024);
  }

  try {
    await setDoc(doc(db, 'events', safeId), payload);
    return {
      ...draft,
      id: safeId,
      ownerUid: user.uid,
      ownerEmail: user.email || '',
      approvalStatus: status,
      rejectionReason: '',
      guestCount: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSharedEvent(
  event: FamilyEvent,
  isAdmin: boolean
): Promise<FamilyEvent> {
  const safeId = makeSafeDocId(event.id, 'evt');
  const path = `events/${safeId}`;
  const nextStatus: ApprovalStatus = isAdmin ? event.approvalStatus : 'pending';
  const nextReason = isAdmin && nextStatus === 'rejected' ? sanitizePlainText(event.rejectionReason, 400) : '';

  const patch: Record<string, unknown> = {
    eventType: sanitizeEventType(event.eventType),
    hostName: sanitizePlainText(event.hostName, 120) || 'कुटुंब',
    honoreeName: sanitizePlainText(event.honoreeName, 180),
    eventDate: sanitizePlainText(event.eventDate, 12),
    eventDay: sanitizePlainText(event.eventDay, 30),
    eventTime: sanitizePlainText(event.eventTime, 60),
    venue: sanitizePlainText(event.venue, 180),
    fullAddress: sanitizePlainText(event.fullAddress, 400),
    inviterName: sanitizePlainText(event.inviterName, 150),
    contactPhone: sanitizePhoneDigits(event.contactPhone).slice(0, 20),
    specialInfo: sanitizePlainText(event.specialInfo, 1000),
    cardTitle: sanitizePlainText(event.cardTitle, 150),
    cardBlessing: sanitizePlainText(event.cardBlessing, 200),
    cardTheme: sanitizePlainText(event.cardTheme, 40) || 'traditional',
    approvalStatus: nextStatus,
    rejectionReason: nextReason,
    guestCount: Math.max(0, Math.min(5000, Math.round(event.guestCount || 0))),
    updatedAt: serverTimestamp(),
  };

  if (event.photoDriveFileId) {
    patch.photoDriveFileId = sanitizePlainText(event.photoDriveFileId, 128);
  }
  if (event.photoUrl && /^https:\/\//i.test(event.photoUrl)) {
    patch.photoUrl = event.photoUrl.slice(0, 1024);
  }

  try {
    await updateDoc(doc(db, 'events', safeId), patch);
    return {
      ...event,
      approvalStatus: nextStatus,
      rejectionReason: nextReason,
      updatedAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSharedEvent(eventId: string): Promise<void> {
  const safeId = makeSafeDocId(eventId, 'evt');
  const path = `events/${safeId}`;
  try {
    await deleteDoc(doc(db, 'events', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* ==================== PRIVATE INVITEE / GUEST LISTS ==================== */

export async function fetchEventInvitees(eventId: string): Promise<InviteeRecord[]> {
  const safeEventId = makeSafeDocId(eventId, 'evt');
  const path = `events/${safeEventId}/invitees`;
  try {
    const snap = await getDocs(query(collection(db, 'events', safeEventId, 'invitees'), limit(500)));
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        const cnt = Number(d.familyCount);
        return {
          id: docSnap.id,
          ownerUid: String(d.ownerUid || ''),
          name: sanitizePlainText(d.name, 120),
          phone: sanitizePhoneDigits(d.phone).slice(0, 20),
          village: sanitizePlainText(d.village, 100),
          address: sanitizePlainText(d.address, 300),
          familyCount: Number.isFinite(cnt) && cnt >= 1 ? Math.min(100, Math.round(cnt)) : 1,
          sourceFile: sanitizePlainText(d.sourceFile, 160),
          createdAt: toMillis(d.createdAt),
        } satisfies InviteeRecord;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function replaceEventInvitees(
  eventId: string,
  eventOwnerUid: string,
  rows: Array<Omit<InviteeRecord, 'createdAt' | 'ownerUid'>>,
  existingIds: string[]
): Promise<InviteeRecord[]> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');
  const safeEventId = makeSafeDocId(eventId, 'evt');
  const ownerForDoc = eventOwnerUid || user.uid;

  // Delete removed rows first
  const keepIds = new Set(rows.map((r) => makeSafeDocId(r.id, 'inv')));
  const toDelete = existingIds.filter((id) => !keepIds.has(id));
  for (let i = 0; i < toDelete.length; i += 200) {
    const batch = writeBatch(db);
    toDelete.slice(i, i + 200).forEach((id) => {
      batch.delete(doc(db, 'events', safeEventId, 'invitees', id));
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `events/${safeEventId}/invitees`);
    }
  }

  const saved: InviteeRecord[] = [];
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200);
    const batch = writeBatch(db);
    chunk.forEach((r) => {
      const safeId = makeSafeDocId(r.id, 'inv');
      const familyCount = Math.max(1, Math.min(100, Math.round(Number(r.familyCount) || 1)));
      const cleanName = sanitizePlainText(r.name, 120);
      const cleanPhone = sanitizePhoneDigits(r.phone).slice(0, 20);
      const cleanVillage = sanitizePlainText(r.village, 100);
      const cleanAddress = sanitizePlainText(r.address, 300);
      const cleanSource = sanitizePlainText(r.sourceFile || 'manual', 160);
      const ref = doc(db, 'events', safeEventId, 'invitees', safeId);

      batch.set(ref, {
        id: safeId,
        ownerUid: ownerForDoc,
        name: cleanName,
        phone: cleanPhone,
        village: cleanVillage,
        address: cleanAddress,
        familyCount,
        sourceFile: cleanSource,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      saved.push({
        id: safeId,
        ownerUid: ownerForDoc,
        name: cleanName,
        phone: cleanPhone,
        village: cleanVillage,
        address: cleanAddress,
        familyCount,
        sourceFile: cleanSource,
        createdAt: Date.now(),
      });
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `events/${safeEventId}/invitees`);
    }
  }

  // Update cached guestCount on parent event doc
  try {
    await updateDoc(doc(db, 'events', safeEventId), {
      guestCount: saved.length,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal if caller is updating invitees without parent patch permission
  }

  return saved;
}

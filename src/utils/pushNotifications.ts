import type { FamilyEvent, FriendContact } from '../types';
import { MARATHI_MONTHS, getEventMeta } from './eventMeta';
import { auth } from './firebase';
import { sanitizeBirthDate, sanitizePhoneDigits } from './security';

export interface UpcomingBirthday {
  friend: FriendContact;
  daysLeft: number; // 0 = today, 1 = tomorrow
  monthDay: string; // MM-DD
  labelMr: string; // e.g. 25 डिसेंबर
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function formatBirthdayMarathi(birthDate?: string): string {
  const clean = sanitizeBirthDate(birthDate);
  if (!clean) return '';
  const [, mmStr, ddStr] = clean.split('-');
  const mIdx = Number(mmStr) - 1;
  const day = Number(ddStr);
  if (mIdx < 0 || mIdx > 11 || !day) return '';
  return `${day} ${MARATHI_MONTHS[mIdx]}`;
}

export function getDaysUntilBirthday(birthDate?: string): number | null {
  const clean = sanitizeBirthDate(birthDate);
  if (!clean) return null;
  const [, mmStr, ddStr] = clean.split('-');
  const month = Number(mmStr) - 1;
  const day = Number(ddStr);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(today.getFullYear(), month, day);
  // Handle Feb 29 in non-leap years gracefully -> Feb 28
  if (next.getMonth() !== month) {
    next = new Date(today.getFullYear(), 1, 28);
  }
  if (next < today) {
    next = new Date(today.getFullYear() + 1, month, day);
    if (next.getMonth() !== month) {
      next = new Date(today.getFullYear() + 1, 1, 28);
    }
  }
  return Math.round((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function getUpcomingBirthdays(
  friends: FriendContact[],
  withinDays = 14
): UpcomingBirthday[] {
  const list: UpcomingBirthday[] = [];
  for (const friend of friends) {
    if (friend.approvalStatus !== 'approved') continue;
    const clean = sanitizeBirthDate(friend.birthDate);
    if (!clean) continue;
    const daysLeft = getDaysUntilBirthday(clean);
    if (daysLeft === null || daysLeft < 0 || daysLeft > withinDays) continue;
    list.push({
      friend,
      daysLeft,
      monthDay: clean.slice(5, 10),
      labelMr: formatBirthdayMarathi(clean),
    });
  }
  return list.sort((a, b) => a.daysLeft - b.daysLeft || a.friend.name.localeCompare(b.friend.name));
}

export function buildBirthdayWishMessage(friendName: string): string {
  return `🎂 वाढदिवसाच्या मनःपूर्वक शुभेच्छा, ${friendName}! 🎉\nतुम्हाला उत्तम आरोग्य, सुख, समृद्धी आणि दीर्घायुष्य लाभो हीच ईश्वरचरणी प्रार्थना! 🌸✨\n— Magic Moment मित्रपरिवार`;
}

export function buildBirthdayWhatsAppUrl(
  friend: FriendContact,
  canUsePhone: boolean
): string {
  const text = encodeURIComponent(buildBirthdayWishMessage(friend.name));
  if (canUsePhone && friend.phone) {
    const digits = sanitizePhoneDigits(friend.phone);
    if (digits.length === 10 && /^[6-9]/.test(digits)) {
      return `https://wa.me/91${digits}?text=${text}`;
    }
    if (digits.length >= 10) {
      return `https://wa.me/${digits}?text=${text}`;
    }
  }
  return `https://wa.me/?text=${text}`;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    return reg;
  } catch {
    return null;
  }
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const token = await auth.currentUser?.getIdToken().catch(() => '');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function getActivePushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  try {
    const reg = (await navigator.serviceWorker.getRegistration('/')) || (await registerServiceWorker());
    if (!reg) return null;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function fetchPushStatus(): Promise<{
  subscriberCount?: number;
  birthdayCount: number;
  todayBirthdayCount: number;
} | null> {
  if (!auth.currentUser) return null;
  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/push/status', { headers });
    if (!res.ok) return null;
    return (await res.json()) as {
      subscriberCount?: number;
      birthdayCount: number;
      todayBirthdayCount: number;
    };
  } catch {
    return null;
  }
}

export async function subscribeToPushNotifications(): Promise<{
  ok: boolean;
  subscriberCount?: number;
  error?: string;
}> {
  if (!isPushSupported()) {
    return { ok: false, error: 'या ब्राउझरमध्ये पुश नोटिफिकेशन उपलब्ध नाही.' };
  }
  if (!auth.currentUser) {
    return { ok: false, error: 'कृपया आधी Google खात्याने लॉगिन करा.' };
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return { ok: false, error: 'कृपया ब्राउझर सेटिंगमधून नोटिफिकेशन परवानगी (Allow) द्या.' };
    }

    const reg = await registerServiceWorker();
    if (!reg) {
      return { ok: false, error: 'Service Worker सुरू होऊ शकला नाही.' };
    }
    await navigator.serviceWorker.ready;

    const keyRes = await fetch('/api/push/public-key');
    const keyCt = (keyRes.headers.get('content-type') || '').toLowerCase();
    if (!keyRes.ok || !keyCt.includes('application/json')) {
      return {
        ok: false,
        error:
          'पुश नोटिफिकेशन सर्व्हर या लिंकवर चालू नाही. कृपया Cloud Run / AI Studio Published लिंकवरून ॲप उघडा.',
      };
    }
    const { publicKey } = (await keyRes.json()) as { publicKey?: string };
    if (!publicKey) {
      return { ok: false, error: 'VAPID public key उपलब्ध नाही.' };
    }

    const appServerKey = urlBase64ToUint8Array(publicKey);
    if (appServerKey.byteLength !== 65 || appServerKey[0] !== 4) {
      return { ok: false, error: 'VAPID_PUBLIC_KEY चुकीची आहे. कृपया Secrets तपासा.' };
    }

    let subscription = await reg.pushManager.getSubscription();
    // If an old subscription used a different VAPID key, unsubscribe and create a fresh one
    if (subscription?.options?.applicationServerKey) {
      const existingBytes = new Uint8Array(subscription.options.applicationServerKey);
      const sameKey =
        existingBytes.length === appServerKey.length &&
        existingBytes.every((b, idx) => b === appServerKey[idx]);
      if (!sameKey) {
        await subscription.unsubscribe().catch(() => undefined);
        subscription = null;
      }
    }

    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey,
      });
    }

    const headers = await getAuthHeaders();
    const saveRes = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers,
      body: JSON.stringify({ subscription: subscription.toJSON() }),
    });
    const saveCt = (saveRes.headers.get('content-type') || '').toLowerCase();
    if (!saveRes.ok || !saveCt.includes('application/json')) {
      const errData = saveCt.includes('application/json')
        ? ((await saveRes.json().catch(() => ({}))) as { error?: string })
        : {};
      return { ok: false, error: errData.error || 'नोटिफिकेशन नोंदणी सेव्ह करता आली नाही.' };
    }
    const data = (await saveRes.json()) as { subscriberCount?: number };
    return { ok: true, subscriberCount: data.subscriberCount };
  } catch (err) {
    const detail = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    console.error('[push:subscribe]', detail);
    return {
      ok: false,
      error: `नोटिफिकेशन सुरू करताना अडचण आली (${err instanceof Error ? err.name : 'Error'}).`,
    };
  }
}

export async function unsubscribeFromPushNotifications(): Promise<boolean> {
  try {
    const sub = await getActivePushSubscription();
    if (!sub) return true;
    const headers = await getAuthHeaders();
    await fetch('/api/push/unsubscribe', {
      method: 'POST',
      headers,
      body: JSON.stringify({ endpoint: sub.endpoint }),
    }).catch(() => undefined);
    await sub.unsubscribe();
    return true;
  } catch {
    return false;
  }
}

export async function sendTestPushNotification(): Promise<{ ok: boolean; error?: string }> {
  try {
    const sub = await getActivePushSubscription();
    if (!sub) {
      return { ok: false, error: 'आधी नोटिफिकेशन सुरू करा.' };
    }
    const headers = await getAuthHeaders();
    const res = await fetch('/api/push/send-test', {
      method: 'POST',
      headers,
      body: JSON.stringify({ endpoint: sub.endpoint }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, error: data.error || 'टेस्ट नोटिफिकेशन पाठवता आले नाही.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'टेस्ट नोटिफिकेशन पाठवताना अडचण आली.' };
  }
}

export async function sendBirthdayBroadcast(friendName?: string): Promise<{
  ok: boolean;
  sent?: number;
  total?: number;
  error?: string;
}> {
  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/push/send-birthday-now', {
      method: 'POST',
      headers,
      body: JSON.stringify(friendName ? { friendName } : {}),
    });
    const data = (await res.json().catch(() => ({}))) as {
      sent?: number;
      total?: number;
      error?: string;
    };
    if (!res.ok) {
      return { ok: false, error: data.error || 'नोटिफिकेशन पाठवता आले नाही.' };
    }
    return { ok: true, sent: data.sent ?? 0, total: data.total ?? 0 };
  } catch {
    return { ok: false, error: 'सर्व्हरशी संपर्क होऊ शकला नाही.' };
  }
}

export async function syncBirthdaysToServer(
  friends: FriendContact[],
  events: FamilyEvent[]
): Promise<void> {
  if (!auth.currentUser) return;
  const birthdays = friends
    .filter((f) => f.approvalStatus === 'approved' && Boolean(sanitizeBirthDate(f.birthDate)))
    .map((f) => ({
      id: f.id,
      name: f.name,
      monthDay: sanitizeBirthDate(f.birthDate).slice(5, 10),
    }));

  const approvedEvents = events
    .filter((e) => e.approvalStatus === 'approved' && /^\d{4}-\d{2}-\d{2}$/.test(e.eventDate))
    .map((e) => ({
      id: e.id,
      title: `${getEventMeta(e.eventType).labelMr}: ${e.honoreeName || e.hostName}`,
      eventDate: e.eventDate,
    }));

  try {
    const headers = await getAuthHeaders();
    await fetch('/api/push/sync-birthdays', {
      method: 'POST',
      headers,
      body: JSON.stringify({ birthdays, events: approvedEvents }),
    });
  } catch {
    // Non-blocking background sync
  }
}

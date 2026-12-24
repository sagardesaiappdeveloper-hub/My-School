import fs from 'fs';
import path from 'path';
import * as webpush from 'web-push';

export interface PushSubscriptionRecord {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  uid: string;
  displayName: string;
  updatedAt: number;
}

export interface BirthdaySnapshot {
  id: string;
  name: string;
  monthDay: string; // MM-DD
}

export interface EventSnapshot {
  id: string;
  title: string;
  eventDate: string; // YYYY-MM-DD
}

interface PushStoreData {
  subscriptions: PushSubscriptionRecord[];
  birthdays: BirthdaySnapshot[];
  events: EventSnapshot[];
  sentLog: Record<string, string>; // key -> YYYY-MM-DD (IST)
}

interface VapidKeys {
  publicKey: string;
  privateKey: string;
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const VAPID_FILE = path.join(DATA_DIR, 'vapid.json');
const STORE_FILE = path.join(DATA_DIR, 'push-store.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadOrCreateVapidKeys(): VapidKeys {
  const envPublic = (process.env.VAPID_PUBLIC_KEY || process.env.vapid_public_key || '')
    .trim()
    .replace(/^["']+|["']+$/g, '');
  const envPrivate = (process.env.VAPID_PRIVATE_KEY || process.env.vapid_private_key || '')
    .trim()
    .replace(/^["']+|["']+$/g, '');
  if (envPublic && envPrivate) {
    return { publicKey: envPublic, privateKey: envPrivate };
  }

  ensureDataDir();
  if (fs.existsSync(VAPID_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(VAPID_FILE, 'utf8')) as Partial<VapidKeys>;
      if (parsed.publicKey && parsed.privateKey) {
        return { publicKey: parsed.publicKey, privateKey: parsed.privateKey };
      }
    } catch {
      // Regenerate below if corrupted
    }
  }

  const generated = webpush.generateVAPIDKeys();
  try {
    fs.writeFileSync(VAPID_FILE, JSON.stringify(generated, null, 2), { mode: 0o600 });
  } catch {
    // Continue with in-memory keys if filesystem is read-only
  }
  return generated;
}

const vapidKeys = loadOrCreateVapidKeys();
const vapidSubject = (process.env.VAPID_SUBJECT || 'mailto:sagardesaiappdeveloper@gmail.com').trim();
webpush.setVapidDetails(vapidSubject, vapidKeys.publicKey, vapidKeys.privateKey);

function loadStore(): PushStoreData {
  ensureDataDir();
  if (fs.existsSync(STORE_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')) as Partial<PushStoreData>;
      return {
        subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : [],
        birthdays: Array.isArray(parsed.birthdays) ? parsed.birthdays : [],
        events: Array.isArray(parsed.events) ? parsed.events : [],
        sentLog: parsed.sentLog && typeof parsed.sentLog === 'object' ? parsed.sentLog : {},
      };
    } catch {
      // Fall through to empty store
    }
  }
  return { subscriptions: [], birthdays: [], events: [], sentLog: {} };
}

function saveStore(store: PushStoreData) {
  ensureDataDir();
  try {
    // Prune sentLog older than 120 keys so file stays compact
    const keys = Object.keys(store.sentLog);
    if (keys.length > 250) {
      const keep = keys.sort((a, b) => store.sentLog[b].localeCompare(store.sentLog[a])).slice(0, 150);
      const nextLog: Record<string, string> = {};
      for (const k of keep) nextLog[k] = store.sentLog[k];
      store.sentLog = nextLog;
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), { mode: 0o600 });
  } catch (err) {
    console.error('[pushService:saveStore]', err instanceof Error ? err.message : String(err));
  }
}

export function getPublicVapidKey(): string {
  return vapidKeys.publicKey;
}

export function getSubscriptionStats() {
  const store = loadStore();
  return {
    subscriberCount: store.subscriptions.length,
    birthdayCount: store.birthdays.length,
    eventCount: store.events.length,
  };
}

export function isUserSubscribed(endpoint?: string, uid?: string): boolean {
  const store = loadStore();
  if (endpoint) return store.subscriptions.some((s) => s.endpoint === endpoint);
  if (uid) return store.subscriptions.some((s) => s.uid === uid);
  return false;
}

export function getSubscriptionOwner(endpoint: string): string | null {
  const store = loadStore();
  const match = store.subscriptions.find((s) => s.endpoint === endpoint);
  return match ? match.uid : null;
}

export function upsertSubscription(record: PushSubscriptionRecord) {
  const store = loadStore();
  const idx = store.subscriptions.findIndex((s) => s.endpoint === record.endpoint);
  if (idx >= 0) {
    store.subscriptions[idx] = record;
  } else {
    store.subscriptions.push(record);
    // Hard cap to avoid unbounded memory/disk growth
    if (store.subscriptions.length > 500) {
      store.subscriptions = store.subscriptions.slice(-500);
    }
  }
  saveStore(store);
  return store.subscriptions.length;
}

export function removeSubscription(endpoint: string): boolean {
  const store = loadStore();
  const before = store.subscriptions.length;
  store.subscriptions = store.subscriptions.filter((s) => s.endpoint !== endpoint);
  if (store.subscriptions.length !== before) {
    saveStore(store);
    return true;
  }
  return false;
}

export function syncBirthdaySnapshots(
  birthdays: BirthdaySnapshot[],
  events?: EventSnapshot[]
) {
  const store = loadStore();
  const cleanBdays: BirthdaySnapshot[] = [];
  const seenB = new Set<string>();
  for (const item of birthdays.slice(0, 500)) {
    const id = String(item.id || '').trim().slice(0, 128);
    const name = String(item.name || '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 100);
    const monthDay = String(item.monthDay || '').trim();
    if (!id || !name || !/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(monthDay)) continue;
    if (seenB.has(id)) continue;
    seenB.add(id);
    cleanBdays.push({ id, name, monthDay });
  }
  store.birthdays = cleanBdays;

  if (Array.isArray(events)) {
    const cleanEvents: EventSnapshot[] = [];
    const seenE = new Set<string>();
    for (const ev of events.slice(0, 200)) {
      const id = String(ev.id || '').trim().slice(0, 128);
      const title = String(ev.title || '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 140);
      const eventDate = String(ev.eventDate || '').trim();
      if (!id || !title || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) continue;
      if (seenE.has(id)) continue;
      seenE.add(id);
      cleanEvents.push({ id, title, eventDate });
    }
    store.events = cleanEvents;
  }

  saveStore(store);
  return { birthdayCount: store.birthdays.length, eventCount: store.events.length };
}

export function getIstDateParts(date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  });
  const parts = fmt.formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value || '2026';
  const month = parts.find((p) => p.type === 'month')?.value || '01';
  const day = parts.find((p) => p.type === 'day')?.value || '01';
  const hour = Number(parts.find((p) => p.type === 'hour')?.value || '0');

  // Compute tomorrow in IST safely via UTC noon math
  const istBase = new Date(`${year}-${month}-${day}T12:00:00Z`);
  istBase.setUTCDate(istBase.getUTCDate() + 1);
  const tmYear = String(istBase.getUTCFullYear());
  const tmMonth = String(istBase.getUTCMonth() + 1).padStart(2, '0');
  const tmDay = String(istBase.getUTCDate()).padStart(2, '0');

  return {
    todayDate: `${year}-${month}-${day}`,
    todayMonthDay: `${month}-${day}`,
    tomorrowDate: `${tmYear}-${tmMonth}-${tmDay}`,
    tomorrowMonthDay: `${tmMonth}-${tmDay}`,
    hour,
  };
}

export async function broadcastPush(payload: PushPayload) {
  const store = loadStore();
  const body = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || '/#friends',
    tag: payload.tag || 'magic-moment-push',
  });

  let sent = 0;
  let failed = 0;
  const deadEndpoints = new Set<string>();

  await Promise.all(
    store.subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: sub.keys },
          body,
          { TTL: 86400 }
        );
        sent += 1;
      } catch (err: unknown) {
        const statusCode =
          typeof (err as { statusCode?: unknown })?.statusCode === 'number'
            ? (err as { statusCode: number }).statusCode
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          deadEndpoints.add(sub.endpoint);
        }
        failed += 1;
      }
    })
  );

  if (deadEndpoints.size > 0) {
    store.subscriptions = store.subscriptions.filter((s) => !deadEndpoints.has(s.endpoint));
    saveStore(store);
  }

  return { sent, failed, removed: deadEndpoints.size, total: store.subscriptions.length };
}

export async function sendPushToEndpoint(endpoint: string, payload: PushPayload) {
  const store = loadStore();
  const sub = store.subscriptions.find((s) => s.endpoint === endpoint);
  if (!sub) return { ok: false, error: 'Subscription not found.' };

  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: sub.keys },
      JSON.stringify({
        title: payload.title,
        body: payload.body,
        url: payload.url || '/#friends',
        tag: payload.tag || 'magic-moment-test',
      }),
      { TTL: 3600 }
    );
    return { ok: true };
  } catch (err: unknown) {
    const statusCode =
      typeof (err as { statusCode?: unknown })?.statusCode === 'number'
        ? (err as { statusCode: number }).statusCode
        : 0;
    if (statusCode === 404 || statusCode === 410) {
      store.subscriptions = store.subscriptions.filter((s) => s.endpoint !== endpoint);
      saveStore(store);
    }
    return { ok: false, error: 'Could not deliver notification to this device.' };
  }
}

export function getTodaysBirthdayNames() {
  const store = loadStore();
  const { todayMonthDay } = getIstDateParts();
  return store.birthdays.filter((b) => b.monthDay === todayMonthDay);
}

export async function checkAndSendDailyReminders(options?: { forceToday?: boolean }) {
  const store = loadStore();
  if (store.subscriptions.length === 0) {
    return { checked: true, sentBatches: 0, sent: 0, reason: 'no-subscribers' };
  }

  const { todayDate, todayMonthDay, tomorrowDate, tomorrowMonthDay, hour } = getIstDateParts();
  const forceToday = Boolean(options?.forceToday);

  // Automatic background run sends between 07:00 and 22:00 IST so members aren't woken at midnight
  if (!forceToday && (hour < 7 || hour > 22)) {
    return { checked: true, sentBatches: 0, sent: 0, reason: 'outside-send-window' };
  }

  let sentBatches = 0;
  let totalSent = 0;

  const todayBirthdays = store.birthdays.filter((b) => {
    if (b.monthDay !== todayMonthDay) return false;
    return forceToday || store.sentLog[`bday-today-${b.id}`] !== todayDate;
  });

  if (todayBirthdays.length > 0) {
    const names = todayBirthdays.map((b) => b.name).join(', ');
    const title =
      todayBirthdays.length === 1
        ? `🎂 आज ${todayBirthdays[0].name} यांचा वाढदिवस आहे!`
        : `🎂 आज ${todayBirthdays.length} मित्रांचा वाढदिवस आहे!`;
    const body = `${names} यांना Magic Moment तर्फे वाढदिवसाच्या मनःपूर्वक शुभेच्छा द्या!`;
    const result = await broadcastPush({
      title,
      body,
      url: '/#friends',
      tag: `bday-today-${todayDate}`,
    });
    sentBatches += 1;
    totalSent += result.sent;
    const freshStore = loadStore();
    for (const b of todayBirthdays) {
      freshStore.sentLog[`bday-today-${b.id}`] = todayDate;
    }
    saveStore(freshStore);
  }

  if (!forceToday) {
    const tomorrowBirthdays = store.birthdays.filter(
      (b) => b.monthDay === tomorrowMonthDay && store.sentLog[`bday-tmrw-${b.id}`] !== todayDate
    );
    if (tomorrowBirthdays.length > 0) {
      const names = tomorrowBirthdays.map((b) => b.name).join(', ');
      const result = await broadcastPush({
        title: `⏰ उद्या वाढदिवस आठवण (${tomorrowBirthdays.length})`,
        body: `उद्या ${names} यांचा वाढदिवस आहे. शुभेच्छा देण्याची आठवण ठेवा!`,
        url: '/#friends',
        tag: `bday-tmrw-${todayDate}`,
      });
      sentBatches += 1;
      totalSent += result.sent;
      const freshStore = loadStore();
      for (const b of tomorrowBirthdays) {
        freshStore.sentLog[`bday-tmrw-${b.id}`] = todayDate;
      }
      saveStore(freshStore);
    }

    // Approved family events happening today or tomorrow
    const upcomingEvents = store.events.filter(
      (e) =>
        (e.eventDate === todayDate || e.eventDate === tomorrowDate) &&
        store.sentLog[`ev-${e.id}-${e.eventDate}`] !== todayDate
    );
    for (const ev of upcomingEvents) {
      const when = ev.eventDate === todayDate ? 'आज' : 'उद्या';
      const result = await broadcastPush({
        title: `📅 ${when} कार्यक्रम आहे!`,
        body: ev.title,
        url: '/#events',
        tag: `ev-${ev.id}-${todayDate}`,
      });
      sentBatches += 1;
      totalSent += result.sent;
      const freshStore = loadStore();
      freshStore.sentLog[`ev-${ev.id}-${ev.eventDate}`] = todayDate;
      saveStore(freshStore);
    }
  }

  return { checked: true, sentBatches, sent: totalSent };
}

let schedulerStarted = false;
export function startPushScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;
  // Check once shortly after boot, then every 15 minutes
  setTimeout(() => {
    void checkAndSendDailyReminders().catch((err) =>
      console.error('[pushScheduler:init]', err instanceof Error ? err.message : String(err))
    );
  }, 15_000);

  setInterval(() => {
    void checkAndSendDailyReminders().catch((err) =>
      console.error('[pushScheduler:tick]', err instanceof Error ? err.message : String(err))
    );
  }, 15 * 60 * 1000);
}

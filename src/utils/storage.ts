import { SEED_MEMORIES, SEED_NOTES } from '../data/seed';
import type { FriendshipNote, Language, MemoryItem } from '../types';

const DB_NAME = 'magic_moment_archive_v1';
const DB_VERSION = 1;
const STORE_MEMORIES = 'memories';
const STORE_NOTES = 'notes';
const LANG_KEY = 'magic_moment_lang';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not available'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_MEMORIES)) {
        db.createObjectStore(STORE_MEMORIES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_NOTES)) {
        db.createObjectStore(STORE_NOTES, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function hydrateMemory(item: MemoryItem): MemoryItem {
  if (item.mediaBlob instanceof Blob) {
    return {
      ...item,
      imageSrc: URL.createObjectURL(item.mediaBlob),
    };
  }
  return item;
}

export async function loadMemories(): Promise<MemoryItem[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_MEMORIES, 'readonly');
    const store = tx.objectStore(STORE_MEMORIES);
    const items = await new Promise<MemoryItem[]>((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result as MemoryItem[]);
      req.onerror = () => reject(req.error);
    });
    if (!items || items.length === 0) {
      await saveAllMemories(SEED_MEMORIES);
      return SEED_MEMORIES;
    }
    return items.map(hydrateMemory).sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return SEED_MEMORIES;
  }
}

export async function saveAllMemories(items: MemoryItem[]): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_MEMORIES, 'readwrite');
    const store = tx.objectStore(STORE_MEMORIES);
    store.clear();
    items.forEach((item) => {
      const toStore = item.mediaBlob instanceof Blob ? { ...item, imageSrc: '' } : item;
      store.put(toStore);
    });
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Graceful fallback if IndexedDB is blocked in private context
  }
}

export async function upsertMemory(item: MemoryItem): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_MEMORIES, 'readwrite');
    const toStore = item.mediaBlob instanceof Blob ? { ...item, imageSrc: '' } : item;
    tx.objectStore(STORE_MEMORIES).put(toStore);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage error gracefully
  }
}

export async function upsertManyMemories(items: MemoryItem[]): Promise<void> {
  if (items.length === 0) return;
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_MEMORIES, 'readwrite');
    const store = tx.objectStore(STORE_MEMORIES);
    items.forEach((item) => {
      const toStore = item.mediaBlob instanceof Blob ? { ...item, imageSrc: '' } : item;
      store.put(toStore);
    });
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage error gracefully
  }
}

export async function deleteMemoryFromDB(id: string): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_MEMORIES, 'readwrite');
    tx.objectStore(STORE_MEMORIES).delete(id);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage error gracefully
  }
}

export async function loadNotes(): Promise<FriendshipNote[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NOTES, 'readonly');
    const store = tx.objectStore(STORE_NOTES);
    const items = await new Promise<FriendshipNote[]>((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result as FriendshipNote[]);
      req.onerror = () => reject(req.error);
    });
    if (!items || items.length === 0) {
      await saveAllNotes(SEED_NOTES);
      return SEED_NOTES;
    }
    return items.sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return SEED_NOTES;
  }
}

export async function saveAllNotes(items: FriendshipNote[]): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NOTES, 'readwrite');
    const store = tx.objectStore(STORE_NOTES);
    store.clear();
    items.forEach((item) => store.put(item));
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage error gracefully
  }
}

export async function upsertNote(note: FriendshipNote): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NOTES, 'readwrite');
    tx.objectStore(STORE_NOTES).put(note);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage error gracefully
  }
}

export async function deleteNoteFromDB(id: string): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NOTES, 'readwrite');
    tx.objectStore(STORE_NOTES).delete(id);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage error gracefully
  }
}

export function loadLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'mr' || saved === 'hi' || saved === 'en') return saved;
  } catch {
    // Ignore
  }
  return 'mr';
}

export function saveLanguage(lang: Language): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Ignore
  }
}

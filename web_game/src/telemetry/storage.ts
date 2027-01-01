import type { ExportedSession, StudyTier } from '../types';

const DB_NAME = 'caper_web_db';
const DB_VERSION = 1;
const STORE_NAME = 'sessions';
const LS_PREFIX = 'caper_session_';

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'session_id' });
          store.createIndex('study_tier', 'study_tier', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function lsSave(session: ExportedSession): void {
  try {
    localStorage.setItem(`${LS_PREFIX}${session.session_id}`, JSON.stringify(session));
  } catch {
    // quota or disabled storage
  }
}

function lsList(): ExportedSession[] {
  const out: ExportedSession[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LS_PREFIX)) {
        const raw = localStorage.getItem(k);
        if (raw) out.push(JSON.parse(raw) as ExportedSession);
      }
    }
  } catch {
    // ignore
  }
  return out;
}

function lsDelete(sessionId: string): void {
  try {
    localStorage.removeItem(`${LS_PREFIX}${sessionId}`);
  } catch {
    // ignore
  }
}

export async function saveSession(session: ExportedSession): Promise<void> {
  const db = await openDb();
  if (!db) {
    lsSave(session);
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(session);
      tx.oncomplete = () => resolve();
      tx.onerror = () => {
        lsSave(session);
        resolve();
      };
    } catch {
      lsSave(session);
      resolve();
    }
  });
}

export async function loadSession(sessionId: string): Promise<ExportedSession | null> {
  const db = await openDb();
  if (!db) {
    const found = lsList().find((s) => s.session_id === sessionId);
    return found ?? null;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(sessionId);
      req.onsuccess = () => resolve((req.result as ExportedSession | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function listSessions(tierFilter?: StudyTier): Promise<ExportedSession[]> {
  const db = await openDb();
  const all = !db
    ? lsList()
    : await new Promise<ExportedSession[]>((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).getAll();
          req.onsuccess = () => resolve((req.result as ExportedSession[]) ?? []);
          req.onerror = () => resolve(lsList());
        } catch {
          resolve(lsList());
        }
      });

  const sorted = [...all].sort((a, b) => (b.started_at || '').localeCompare(a.started_at || ''));
  return tierFilter ? sorted.filter((s) => s.study_tier === tierFilter) : sorted;
}

export async function deleteSession(sessionId: string): Promise<void> {
  const db = await openDb();
  if (!db) {
    lsDelete(sessionId);
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(sessionId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => {
        lsDelete(sessionId);
        resolve();
      };
    } catch {
      lsDelete(sessionId);
      resolve();
    }
  });
}

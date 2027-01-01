import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import type { ExportedSession, StudyTier } from '../types';
import { FIREBASE_CONFIG, FORMAL_CLOUD_ENABLED, RESEARCHER_EMAIL } from './firebaseConfig';
import { loadSession } from './storage';

const PENDING_KEY = 'caper_cloud_pending_ids';
const COLLECTION = 'sessions';

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let cloudAvailable = typeof window !== 'undefined';

export type CloudSyncState =
  | { status: 'idle'; pending: number }
  | { status: 'syncing'; pending: number }
  | { status: 'synced'; lastSyncedAt: string; pending: number }
  | { status: 'queued'; reason: string; pending: number };

const syncListeners = new Set<(state: CloudSyncState) => void>();
let currentSyncState: CloudSyncState = { status: 'idle', pending: 0 };

function emitSync(next: CloudSyncState): void {
  currentSyncState = next;
  for (const cb of syncListeners) cb(next);
}

export function onCloudSyncState(cb: (state: CloudSyncState) => void): () => void {
  syncListeners.add(cb);
  cb(currentSyncState);
  return () => syncListeners.delete(cb);
}

function getPendingIds(): string[] {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function setPendingIds(ids: string[]): void {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // ignore storage errors
  }
}

function markPending(sessionId: string): number {
  const next = Array.from(new Set([...getPendingIds(), sessionId]));
  setPendingIds(next);
  return next.length;
}

function clearPending(sessionId: string): number {
  const next = getPendingIds().filter((id) => id !== sessionId);
  setPendingIds(next);
  return next.length;
}

function getFirebase(): { app: FirebaseApp; auth: Auth; db: Firestore } | null {
  if (!cloudAvailable || !FIREBASE_CONFIG.projectId) return null;
  try {
    if (!appInstance) {
      appInstance = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
      authInstance = getAuth(appInstance);
      dbInstance = getFirestore(appInstance);
    }
    return { app: appInstance, auth: authInstance!, db: dbInstance! };
  } catch {
    cloudAvailable = false;
    return null;
  }
}

export function isResearcherUser(user: User | null): boolean {
  return Boolean(
    user &&
      !user.isAnonymous &&
      user.emailVerified &&
      user.email?.toLowerCase() === RESEARCHER_EMAIL.toLowerCase()
  );
}

export function getCurrentUser(): User | null {
  const fb = getFirebase();
  return fb ? fb.auth.currentUser : null;
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  const fb = getFirebase();
  if (!fb) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(fb.auth, cb);
}

export async function ensureParticipantAuth(): Promise<User | null> {
  const fb = getFirebase();
  if (!fb) return null;
  if (fb.auth.currentUser) return fb.auth.currentUser;
  const cred = await signInAnonymously(fb.auth);
  return cred.user;
}

export async function signInResearcherGoogle(): Promise<User> {
  const fb = getFirebase();
  if (!fb) throw new Error('Firebase is unavailable in this environment.');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(fb.auth, provider);
  if (!isResearcherUser(cred.user)) {
    await signOut(fb.auth);
    throw new Error(`Signed in as ${cred.user.email ?? 'unknown'}, which is not authorized for the Researcher Dashboard.`);
  }
  return cred.user;
}

export async function signOutFirebase(): Promise<void> {
  const fb = getFirebase();
  if (!fb) return;
  await signOut(fb.auth);
}

/**
 * Strip undefined values recursively because Firestore rejects `undefined` inside objects/arrays.
 */
function sanitizeForFirestore<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

/**
 * Upload or update a session document in Firestore (`sessions/{session_id}`).
 * Keeps zero PII: uses only anonymous UID (`owner_uid`) + anonymous `participant_id`.
 * Gracefully queues locally if offline, formal-locked, or Firebase Auth/Firestore is unavailable.
 */
export async function syncSessionToCloud(session: ExportedSession): Promise<boolean> {
  if (session.study_tier === 'formal' && !FORMAL_CLOUD_ENABLED) {
    emitSync({
      status: 'queued',
      reason: 'Formal cloud uploads are locked pending IRB approval (saved locally).',
      pending: getPendingIds().length,
    });
    return false;
  }

  const fb = getFirebase();
  if (!fb || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    const p = markPending(session.session_id);
    emitSync({ status: 'queued', reason: 'Offline — queued for auto-sync.', pending: p });
    return false;
  }

  emitSync({ status: 'syncing', pending: getPendingIds().length });
  try {
    const user = await ensureParticipantAuth();
    if (!user) throw new Error('Anonymous authentication unavailable.');

    const clean = sanitizeForFirestore(session);
    const payload = {
      ...clean,
      owner_uid: user.uid,
      updated_at: serverTimestamp(),
    };

    await setDoc(doc(fb.db, COLLECTION, session.session_id), payload);
    const remaining = clearPending(session.session_id);
    emitSync({ status: 'synced', lastSyncedAt: new Date().toISOString(), pending: remaining });
    return true;
  } catch (err) {
    const p = markPending(session.session_id);
    const msg = err instanceof Error ? err.message : 'Cloud sync error';
    emitSync({ status: 'queued', reason: msg, pending: p });
    return false;
  }
}

export async function deleteSessionFromCloud(sessionId: string): Promise<void> {
  clearPending(sessionId);
  const fb = getFirebase();
  if (!fb || !fb.auth.currentUser) return;
  try {
    await deleteDoc(doc(fb.db, COLLECTION, sessionId));
  } catch {
    // Non-fatal if doc was never uploaded or user lacks remote session
  }
}

export async function flushPendingCloudQueue(): Promise<number> {
  const ids = getPendingIds();
  if (!ids.length) return 0;
  let syncedCount = 0;
  for (const id of ids) {
    const local = await loadSession(id);
    if (!local) {
      clearPending(id);
      continue;
    }
    const ok = await syncSessionToCloud(local);
    if (ok) syncedCount += 1;
  }
  return syncedCount;
}

/**
 * Fetch sessions from Firestore for the authorized Researcher Dashboard.
 * Requires Google Sign-In matching RESEARCHER_EMAIL enforced by `firestore.rules`.
 */
export async function fetchCloudSessions(tierFilter?: StudyTier): Promise<ExportedSession[]> {
  const fb = getFirebase();
  if (!fb) throw new Error('Firebase is unavailable.');
  if (!isResearcherUser(fb.auth.currentUser)) {
    throw new Error('Sign in with the authorized researcher Google account first.');
  }

  const colRef = collection(fb.db, COLLECTION);
  const q = tierFilter
    ? query(colRef, where('study_tier', '==', tierFilter), orderBy('started_at', 'desc'))
    : query(colRef, orderBy('started_at', 'desc'));
  const snap = await getDocs(q);
  const out: ExportedSession[] = [];
  snap.forEach((docSnap) => {
    const d = docSnap.data() as Record<string, unknown>;
    const { owner_uid: _o, updated_at: _u, ...rest } = d;
    out.push(rest as unknown as ExportedSession);
  });
  return out;
}

export function attachOnlineSyncListener(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('online', () => {
    void flushPendingCloudQueue();
  });
}

import { collection, onSnapshot, doc, setDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { Notice } from '../types';
import { NOTICES as DEFAULT_NOTICES } from './schoolData';

const LOCAL_STORAGE_KEY = 'arps_live_notices_directory_v1';
export const NOTICES_UPDATED_EVENT = 'arps_notices_updated';
const BROADCAST_CHANNEL_NAME = 'arps_notices_channel';

// In-memory cache for zero-latency synchronous reads
let memoryNoticesCache: Notice[] = loadInitialNotices();
let isFirestoreInitialized = false;

function loadInitialNotices(): Notice[] {
  if (typeof window === 'undefined') {
    return DEFAULT_NOTICES;
  }
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed: Notice[] = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Failed to parse notices from localStorage:', err);
  }
  return DEFAULT_NOTICES;
}

function persistLocal(notices: Notice[]) {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(notices));
    } catch {
      // ignore
    }
  }
}

function notifyNoticesUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(NOTICES_UPDATED_EVENT));
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
        bc.postMessage({ type: NOTICES_UPDATED_EVENT });
        bc.close();
      }
    } catch {
      // Fallback
    }
  }
}

/**
 * Sanitize notice data to ensure it complies with Firestore security rules and schema.
 */
function sanitizeNoticeForFirestore(n: Notice, orderIndex: number) {
  return {
    id: n.id,
    title: (n.title || '').trim().substring(0, 250),
    category: (n.category || 'Notice').trim().substring(0, 80),
    date: (n.date || new Date().toLocaleDateString('en-GB')).trim().substring(0, 50),
    department: (n.department || 'Administrative Office').trim().substring(0, 120),
    location: (n.location || 'ARPS Agartala Campus').trim().substring(0, 150),
    description: (n.description || '').trim().substring(0, 10000),
    fileUrl: (n.fileUrl || '#').trim().substring(0, 1000),
    isUrgent: Boolean(n.isUrgent),
    isNew: Boolean(n.isNew),
    order: typeof n.order === 'number' ? n.order : orderIndex,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Initialize real-time Cloud Firestore synchronization across all devices.
 */
export function initFirestoreNoticesSync(): () => void {
  if (isFirestoreInitialized || typeof window === 'undefined') {
    return () => {};
  }
  isFirestoreInitialized = true;

  try {
    const noticesCol = collection(db, 'notices');
    const unsubscribe = onSnapshot(
      noticesCol,
      (snapshot) => {
        if (snapshot.empty) {
          // Cloud database is empty; seed initial school default notices so all devices have them
          console.info('Firestore notices collection empty, seeding defaults to cloud...');
          seedDefaultNoticesToFirestore();
          return;
        }

        const cloudNotices: Notice[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          cloudNotices.push({
            id: docSnap.id,
            title: data.title || '',
            category: data.category || 'Notice',
            date: data.date || '',
            department: data.department || 'Administrative Office',
            location: data.location || 'ARPS Agartala Campus',
            description: data.description || '',
            fileUrl: data.fileUrl || '#',
            isUrgent: Boolean(data.isUrgent),
            isNew: Boolean(data.isNew),
            order: typeof data.order === 'number' ? data.order : 999,
          });
        });

        // Sort by order or keep urgent/newest at top
        cloudNotices.sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

        memoryNoticesCache = cloudNotices;
        persistLocal(cloudNotices);
        notifyNoticesUpdated();
      },
      (error) => {
        console.warn('Firestore notices onSnapshot warning (using local cache):', error.message);
      }
    );

    return unsubscribe;
  } catch (err) {
    console.error('Failed to initialize Firestore notices listener:', err);
    return () => {};
  }
}

// Start Firestore sync immediately on module load
if (typeof window !== 'undefined') {
  initFirestoreNoticesSync();
}

/**
 * Seed default notices to Firestore if cloud database is empty.
 */
async function seedDefaultNoticesToFirestore() {
  try {
    const batch = writeBatch(db);
    DEFAULT_NOTICES.forEach((notice, idx) => {
      const docRef = doc(db, 'notices', notice.id);
      batch.set(docRef, sanitizeNoticeForFirestore(notice, idx));
    });
    await batch.commit();
    console.info('Seeded default notices to Cloud Firestore.');
  } catch (err) {
    console.warn('Could not seed notices to Firestore:', err);
  }
}

/**
 * Subscribes to live notice updates across the current window, open tabs, and cloud changes.
 */
export function subscribeToNoticesUpdates(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleUpdate = () => callback();
  window.addEventListener(NOTICES_UPDATED_EVENT, handleUpdate);
  window.addEventListener('storage', handleUpdate);

  let bc: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      bc.onmessage = () => callback();
    }
  } catch {
    // Fallback
  }

  return () => {
    window.removeEventListener(NOTICES_UPDATED_EVENT, handleUpdate);
    window.removeEventListener('storage', handleUpdate);
    if (bc) {
      try {
        bc.close();
      } catch {
        // Safe ignore
      }
    }
  };
}

/**
 * Retrieves the live notices list (from cloud memory cache, falling back to localStorage/defaults).
 */
export function getLiveNoticesList(): Notice[] {
  return memoryNoticesCache && memoryNoticesCache.length > 0 ? memoryNoticesCache : loadInitialNotices();
}

/**
 * Insert a new notice, write to Cloud Firestore for cross-device visibility, and persist locally.
 */
export function saveNotice(data: Omit<Notice, 'id'> & { id?: string }): Notice[] {
  const current = getLiveNoticesList();
  const id = data.id || `n-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const newNotice: Notice = {
    ...data,
    id,
    date: data.date || new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    department: data.department || 'Administrative Office',
    location: data.location || 'ARPS Agartala Campus',
    category: data.category || 'Notice',
    isNew: true,
    order: 0,
  };

  const updated = [newNotice, ...current.map((item, idx) => ({ ...item, order: idx + 1 }))];
  memoryNoticesCache = updated;
  persistLocal(updated);
  notifyNoticesUpdated();

  // Persist to Cloud Firestore for cross-device sync
  try {
    const docRef = doc(db, 'notices', id);
    setDoc(docRef, sanitizeNoticeForFirestore(newNotice, 0)).catch((err) => {
      console.warn('Firestore saveNotice background write issue:', err);
    });
  } catch (err) {
    console.error('Error writing notice to Firestore:', err);
  }

  return updated;
}

/**
 * Update an existing notice by ID, write to Cloud Firestore, and persist.
 */
export function updateNotice(updatedNotice: Notice): Notice[] {
  const current = getLiveNoticesList();
  const index = current.findIndex((item) => item.id === updatedNotice.id);
  const updated = current.map((item, idx) =>
    item.id === updatedNotice.id
      ? {
          ...item,
          ...updatedNotice,
        }
      : item
  );

  memoryNoticesCache = updated;
  persistLocal(updated);
  notifyNoticesUpdated();

  // Persist to Cloud Firestore for cross-device sync
  try {
    const docRef = doc(db, 'notices', updatedNotice.id);
    const orderIndex = index >= 0 ? index : 0;
    setDoc(docRef, sanitizeNoticeForFirestore(updatedNotice, orderIndex), { merge: true }).catch((err) => {
      console.warn('Firestore updateNotice background write issue:', err);
    });
  } catch (err) {
    console.error('Error updating notice in Firestore:', err);
  }

  return updated;
}

/**
 * Delete a notice by ID from Cloud Firestore and local storage.
 */
export function deleteNotice(id: string): Notice[] {
  const current = getLiveNoticesList();
  const updated = current.filter((item) => item.id !== id);

  memoryNoticesCache = updated;
  persistLocal(updated);
  notifyNoticesUpdated();

  // Delete from Cloud Firestore
  try {
    const docRef = doc(db, 'notices', id);
    deleteDoc(docRef).catch((err) => {
      console.warn('Firestore deleteNotice background write issue:', err);
    });
  } catch (err) {
    console.error('Error deleting notice from Firestore:', err);
  }

  return updated;
}

/**
 * Toggle urgent status of a notice in Cloud Firestore and local storage.
 */
export function toggleNoticeUrgent(id: string): Notice[] {
  const current = getLiveNoticesList();
  let updatedNotice: Notice | null = null;
  const updated = current.map((item) => {
    if (item.id === id) {
      const isUrgent = !item.isUrgent;
      updatedNotice = { ...item, isUrgent };
      return updatedNotice;
    }
    return item;
  });

  memoryNoticesCache = updated;
  persistLocal(updated);
  notifyNoticesUpdated();

  if (updatedNotice) {
    try {
      const docRef = doc(db, 'notices', id);
      setDoc(docRef, { isUrgent: (updatedNotice as Notice).isUrgent }, { merge: true }).catch((err) => {
        console.warn('Firestore toggleNoticeUrgent background write issue:', err);
      });
    } catch (err) {
      console.error('Error updating notice urgency in Firestore:', err);
    }
  }

  return updated;
}

/**
 * Reset notices to school default list in Cloud Firestore and local storage.
 */
export function resetNoticesToDefaults(): Notice[] {
  memoryNoticesCache = DEFAULT_NOTICES;
  persistLocal(DEFAULT_NOTICES);
  notifyNoticesUpdated();

  // Seed default notices back into Firestore
  seedDefaultNoticesToFirestore();

  return DEFAULT_NOTICES;
}

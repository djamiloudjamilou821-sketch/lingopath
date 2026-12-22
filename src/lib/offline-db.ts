import type {
  OfflineCoursePack,
  OfflineSyncEvent,
} from "@/types/database";

const DB_NAME = "lingopath-offline-db";
const DB_VERSION = 1;
const COURSE_STORE = "course_packs";
const QUEUE_STORE = "sync_queue";

const LS_COURSE_PREFIX = "lingopath_course_pack_";
const LS_QUEUE_KEY = "lingopath_sync_queue";
const LS_LOCAL_PROGRESS_KEY = "lingopath_local_completed_lessons";

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(COURSE_STORE)) {
          db.createObjectStore(COURSE_STORE, { keyPath: "course.id" });
        }
        if (!db.objectStoreNames.contains(QUEUE_STORE)) {
          db.createObjectStore(QUEUE_STORE, { keyPath: "client_event_id" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveCoursePackOffline(pack: OfflineCoursePack): Promise<void> {
  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(COURSE_STORE, "readwrite");
      tx.objectStore(COURSE_STORE).put(pack);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }
  try {
    localStorage.setItem(`${LS_COURSE_PREFIX}${pack.course.id}`, JSON.stringify(pack));
  } catch {
    // Ignore storage quota errors
  }
}

export async function getCoursePackOffline(courseId: string): Promise<OfflineCoursePack | null> {
  const db = await openDb();
  if (db) {
    const found = await new Promise<OfflineCoursePack | null>((resolve) => {
      const tx = db.transaction(COURSE_STORE, "readonly");
      const req = tx.objectStore(COURSE_STORE).get(courseId);
      req.onsuccess = () => resolve((req.result as OfflineCoursePack) || null);
      req.onerror = () => resolve(null);
    });
    if (found) return found;
  }

  try {
    const raw = localStorage.getItem(`${LS_COURSE_PREFIX}${courseId}`);
    return raw ? (JSON.parse(raw) as OfflineCoursePack) : null;
  } catch {
    return null;
  }
}

export async function findCachedLessonOffline(lessonId: string): Promise<{
  course: OfflineCoursePack["course"];
  unitTitle: string;
  lesson: OfflineCoursePack["units"][number]["lessons"][number];
  exercises: OfflineCoursePack["exercisesByLesson"][string];
} | null> {
  const db = await openDb();
  if (db) {
    const packs = await new Promise<OfflineCoursePack[]>((resolve) => {
      const tx = db.transaction(COURSE_STORE, "readonly");
      const req = tx.objectStore(COURSE_STORE).getAll();
      req.onsuccess = () => resolve((req.result as OfflineCoursePack[]) || []);
      req.onerror = () => resolve([]);
    });
    for (const pack of packs) {
      for (const unit of pack.units) {
        const lesson = unit.lessons.find((l) => l.id === lessonId);
        if (lesson) {
          return {
            course: pack.course,
            unitTitle: unit.title,
            lesson,
            exercises: pack.exercisesByLesson[lessonId] || [],
          };
        }
      }
    }
  }
  return null;
}

export async function listOfflineCoursePacks(): Promise<OfflineCoursePack[]> {
  const db = await openDb();
  if (db) {
    const packs = await new Promise<OfflineCoursePack[]>((resolve) => {
      const tx = db.transaction(COURSE_STORE, "readonly");
      const req = tx.objectStore(COURSE_STORE).getAll();
      req.onsuccess = () => resolve((req.result as OfflineCoursePack[]) || []);
      req.onerror = () => resolve([]);
    });
    if (packs.length > 0) return packs;
  }
  return [];
}

export async function enqueueSyncEvent(event: OfflineSyncEvent): Promise<void> {
  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(QUEUE_STORE, "readwrite");
      tx.objectStore(QUEUE_STORE).put(event);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } else {
    try {
      const existing = readLocalQueue();
      existing.push(event);
      localStorage.setItem(LS_QUEUE_KEY, JSON.stringify(existing));
    } catch {
      // Ignore
    }
  }

  // Track locally completed lesson IDs so offline Learn screen shows progress immediately
  try {
    const ids = new Set<string>(getLocalCompletedLessonIds());
    ids.add(event.lesson_id);
    localStorage.setItem(LS_LOCAL_PROGRESS_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore
  }

  window.dispatchEvent(new CustomEvent("lingopath:queue-updated"));
}

function readLocalQueue(): OfflineSyncEvent[] {
  try {
    const raw = localStorage.getItem(LS_QUEUE_KEY);
    return raw ? (JSON.parse(raw) as OfflineSyncEvent[]) : [];
  } catch {
    return [];
  }
}

export function getLocalCompletedLessonIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LS_LOCAL_PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export async function getQueuedSyncEvents(): Promise<OfflineSyncEvent[]> {
  const db = await openDb();
  if (db) {
    return new Promise<OfflineSyncEvent[]>((resolve) => {
      const tx = db.transaction(QUEUE_STORE, "readonly");
      const req = tx.objectStore(QUEUE_STORE).getAll();
      req.onsuccess = () => resolve((req.result as OfflineSyncEvent[]) || []);
      req.onerror = () => resolve(readLocalQueue());
    });
  }
  return readLocalQueue();
}

export async function removeSyncedEvents(eventIds: string[]): Promise<void> {
  if (eventIds.length === 0) return;
  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(QUEUE_STORE, "readwrite");
      const store = tx.objectStore(QUEUE_STORE);
      eventIds.forEach((id) => store.delete(id));
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }
  try {
    const remaining = readLocalQueue().filter((e) => !eventIds.includes(e.client_event_id));
    localStorage.setItem(LS_QUEUE_KEY, JSON.stringify(remaining));
  } catch {
    // Ignore
  }
  window.dispatchEvent(new CustomEvent("lingopath:queue-updated"));
}

export async function flushSyncQueue(): Promise<{ synced: number; failed: number }> {
  if (typeof window === "undefined" || !navigator.onLine) {
    return { synced: 0, failed: 0 };
  }

  const events = await getQueuedSyncEvents();
  if (events.length === 0) return { synced: 0, failed: 0 };

  try {
    const res = await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ events }),
    });
    if (!res.ok) {
      return { synced: 0, failed: events.length };
    }
    const data = (await res.json()) as { syncedIds?: string[] };
    const syncedIds = data.syncedIds ?? events.map((e) => e.client_event_id);
    await removeSyncedEvents(syncedIds);
    return { synced: syncedIds.length, failed: events.length - syncedIds.length };
  } catch {
    return { synced: 0, failed: events.length };
  }
}

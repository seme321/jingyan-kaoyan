export interface StrokePoint {
  x: number;
  y: number;
  p: number;
}

export type StrokeShape = 'freehand' | 'line' | 'arrow' | 'rect';

export interface SketchStroke {
  points: StrokePoint[];
  colorId: string;
  width: number;
  isEraser: boolean;
  shape?: StrokeShape;
}

export interface SketchPage {
  id: string;
  strokes: SketchStroke[];
  redoStack: SketchStroke[];
  bgSrc: string | null;
}

export interface CameraState {
  zoom: number;
  panX: number;
  panY: number;
}

export interface PersistedSketchSession {
  key: string;
  pages: SketchPage[];
  pageIdx: number;
  camera: CameraState;
  updatedAt: number;
}

const DB_NAME = 'jingyan_sketch_v1';
const DB_VERSION = 1;
const STORE_SESSIONS = 'sessions';
const MAX_STORED_SESSIONS = 200;

function openSketchDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
        const store = db.createObjectStore(STORE_SESSIONS, { keyPath: 'key' });
        store.createIndex('by_updated', 'updatedAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open sketch DB'));
  });
}

function hasSessionContent(pages: SketchPage[]): boolean {
  return pages.some((p) => (p.strokes && p.strokes.length > 0) || Boolean(p.bgSrc));
}

export async function loadSketchSession(key: string): Promise<PersistedSketchSession | null> {
  try {
    const db = await openSketchDb();
    return await new Promise<PersistedSketchSession | null>((resolve) => {
      const tx = db.transaction(STORE_SESSIONS, 'readonly');
      const req = tx.objectStore(STORE_SESSIONS).get(key);
      req.onsuccess = () => {
        const res = req.result as PersistedSketchSession | undefined;
        if (!res || !Array.isArray(res.pages) || res.pages.length === 0) {
          resolve(null);
          return;
        }
        const normalizedPages: SketchPage[] = res.pages.map((p, idx) => ({
          id: typeof p.id === 'string' && p.id ? p.id : `page-restored-${idx}`,
          strokes: Array.isArray(p.strokes) ? p.strokes : [],
          redoStack: [],
          bgSrc: typeof p.bgSrc === 'string' ? p.bgSrc : null,
        }));
        resolve({
          key,
          pages: normalizedPages,
          pageIdx: Math.max(0, Math.min(Number(res.pageIdx ?? 0), normalizedPages.length - 1)),
          camera: res.camera && typeof res.camera.zoom === 'number'
            ? res.camera
            : { zoom: 1, panX: 16, panY: 16 },
          updatedAt: Number(res.updatedAt ?? Date.now()),
        });
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function deleteSketchSession(key: string): Promise<void> {
  try {
    const db = await openSketchDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_SESSIONS, 'readwrite');
      tx.objectStore(STORE_SESSIONS).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    // Silent fallback
  }
}

export async function saveSketchSession(session: PersistedSketchSession): Promise<void> {
  try {
    if (!hasSessionContent(session.pages)) {
      await deleteSketchSession(session.key);
      return;
    }

    const compactPages: SketchPage[] = session.pages.map((p) => ({
      id: p.id,
      strokes: p.strokes,
      redoStack: [],
      bgSrc: p.bgSrc,
    }));

    const payload: PersistedSketchSession = {
      key: session.key,
      pages: compactPages,
      pageIdx: session.pageIdx,
      camera: session.camera,
      updatedAt: session.updatedAt,
    };

    const db = await openSketchDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_SESSIONS, 'readwrite');
      const store = tx.objectStore(STORE_SESSIONS);
      store.put(payload);

      const countReq = store.count();
      countReq.onsuccess = () => {
        const total = countReq.result;
        if (total > MAX_STORED_SESSIONS) {
          let toDelete = total - MAX_STORED_SESSIONS;
          const idx = store.index('by_updated');
          const cursorReq = idx.openCursor();
          cursorReq.onsuccess = () => {
            const cursor = cursorReq.result;
            if (!cursor || toDelete <= 0) return;
            if (cursor.primaryKey !== session.key) {
              cursor.delete();
              toDelete--;
            }
            cursor.continue();
          };
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    // Silent fallback
  }
}

export type SerializedBody = { kind: "json"; value: unknown } | { kind: "form"; entries: [string, string | Blob][] };

export type CachedResponse = {
  key: string;
  data: unknown;
  version?: string;
  savedAt: number;
};

export type QueuedMutation = {
  id: string;
  key: string;
  method: string;
  path: string;
  body: SerializedBody | null;
  label: string;
  createdAt: number;
  attempts: number;
  baseSnapshot?: unknown;
  lastError?: string;
};

export type ConflictRecord = {
  id: string;
  path: string;
  label: string;
  baseVersion?: string;
  serverVersion?: string;
  baseSnapshot?: unknown;
  serverSnapshot?: unknown;
  resolvedAt: number;
};

const DB_NAME = "merci-offline";
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function offlineDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    const opening = new Promise<IDBDatabase>((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        reject(new Error("Offline storage is not supported in this browser."));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("responses")) db.createObjectStore("responses", { keyPath: "key" });
        if (!db.objectStoreNames.contains("queue")) db.createObjectStore("queue", { keyPath: "id" });
        if (!db.objectStoreNames.contains("conflicts")) db.createObjectStore("conflicts", { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }).catch((error: unknown) => {
      dbPromise = null;
      throw error;
    });
    dbPromise = opening;
    return opening;
  }
  return dbPromise;
}

async function withStore<T>(name: string, mode: IDBTransactionMode, run: (store: IDBObjectStore) => Promise<T> | T): Promise<T> {
  const db = await offlineDb();
  const tx = db.transaction(name, mode);
  const done = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
  const result = run(tx.objectStore(name));
  await done;
  return result instanceof Promise ? await result : result;
}

export function getCachedResponse(key: string): Promise<CachedResponse | undefined> {
  return withStore("responses", "readonly", (store) => request(store.get(key) as IDBRequest<CachedResponse | undefined>));
}

export function putCachedResponse(entry: CachedResponse): Promise<void> {
  return withStore("responses", "readwrite", (store) => {
    store.put(entry);
  });
}

export function enqueueMutation(entry: QueuedMutation): Promise<void> {
  return withStore("queue", "readwrite", (store) => {
    store.put(entry);
  });
}

export function listMutations(): Promise<QueuedMutation[]> {
  return withStore("queue", "readonly", (store) => request(store.getAll() as IDBRequest<QueuedMutation[]>)).then((rows) =>
    rows.sort((a, b) => a.createdAt - b.createdAt),
  );
}

export function updateMutation(entry: QueuedMutation): Promise<void> {
  return enqueueMutation(entry);
}

export function removeMutation(id: string): Promise<void> {
  return withStore("queue", "readwrite", (store) => {
    store.delete(id);
  });
}

export function logConflict(entry: ConflictRecord): Promise<void> {
  return withStore("conflicts", "readwrite", (store) => {
    store.put(entry);
  });
}

export function listConflicts(): Promise<ConflictRecord[]> {
  return withStore("conflicts", "readonly", (store) => request(store.getAll() as IDBRequest<ConflictRecord[]>)).then((rows) =>
    rows.sort((a, b) => b.resolvedAt - a.resolvedAt),
  );
}

export function removeConflict(id: string): Promise<void> {
  return withStore("conflicts", "readwrite", (store) => {
    store.delete(id);
  });
}

export async function clearOfflineData(): Promise<void> {
  await withStore("queue", "readwrite", (store) => {
    store.clear();
  });
  await withStore("conflicts", "readwrite", (store) => {
    store.clear();
  });
}

export function offlineId(prefix: string) {
  const random = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${random}`;
}

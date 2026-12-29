// Reference template: copy to src/storage/db.ts. Tiny native IndexedDB wrapper with versioned migrations.
const DB_NAME = 'app-db';
const DB_VERSION = 1;

// Add one function per schema version. Never edit old migrations.
const migrations: Array<(db: IDBDatabase, tx: IDBTransaction) => void> = [
  (db) => {
    db.createObjectStore('documents', { keyPath: 'id' });
    db.createObjectStore('settings');
  },
];

let dbPromise: Promise<IDBDatabase> | undefined;

export function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (event) => {
      const tx = req.transaction!;
      for (let v = event.oldVersion; v < DB_VERSION; v++) migrations[v]!(req.result, tx);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('IndexedDB upgrade blocked by another tab'));
  });
  return dbPromise;
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function get<T>(store: string, key: IDBValidKey): Promise<T | undefined> {
  const db = await openDb();
  return request<T | undefined>(db.transaction(store).objectStore(store).get(key));
}

export async function put<T>(store: string, value: T, key?: IDBValidKey): Promise<void> {
  const db = await openDb();
  try {
    await request(db.transaction(store, 'readwrite').objectStore(store).put(value, key));
  } catch (err) {
    if (err instanceof DOMException && err.name === 'QuotaExceededError') {
      throw new Error('Storage is full. Export or delete some data.');
    }
    throw err;
  }
}

export async function remove(store: string, key: IDBValidKey): Promise<void> {
  const db = await openDb();
  await request(db.transaction(store, 'readwrite').objectStore(store).delete(key));
}

// Ask the browser not to evict our data. Call once at startup.
export async function requestPersistence(): Promise<boolean> {
  return (await navigator.storage?.persist?.()) ?? false;
}

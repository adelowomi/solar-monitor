// Mirrored in public/sw.js — a service worker cannot import a bundled
// module, so the dedupe logic there is a hand-kept copy of this file. Both
// MUST use the same DB_NAME, STORE, DB version, MAX_AGE_MS and semantics
// (see seen-idb.test.ts, which fails if these drift): drift here means a
// push notification and its replayed SSE twin both alarm, which is exactly
// what this machinery exists to prevent.
const DB_NAME = "sunhouse-alerts";
const STORE = "seen";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE)) database.createObjectStore(STORE);
    };
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error("Could not open the seen-alerts database"));
    };
  });
}

/**
 * Returns true the first time an id is seen. Shared by the page and the
 * service worker so whichever receives an event first handles it.
 */
export async function markSeenIdb(id: string): Promise<boolean> {
  const database = await open();
  try {
    return await new Promise<boolean>((resolve, reject) => {
      const transaction = database.transaction(STORE, "readwrite");
      const store = transaction.objectStore(STORE);
      const lookup = store.get(id);
      lookup.onsuccess = () => {
        if (lookup.result !== undefined) { resolve(false); return; }
        store.put(Date.now(), id);
        resolve(true);
      };
      lookup.onerror = () => {
        reject(lookup.error ?? new Error("Could not read the seen-alerts store"));
      };
      transaction.onerror = () => {
        reject(transaction.error ?? new Error("The seen-alerts transaction failed"));
      };
    });
  } finally {
    prune(database);
    database.close();
  }
}

function prune(database: IDBDatabase): void {
  try {
    const transaction = database.transaction(STORE, "readwrite");
    const store = transaction.objectStore(STORE);
    const cursorRequest = store.openCursor();
    cursorRequest.onsuccess = () => {
      const cursor = cursorRequest.result;
      if (!cursor) return;
      if (Date.now() - (cursor.value as number) > MAX_AGE_MS) void cursor.delete();
      cursor.continue();
    };
  } catch (error) {
    console.warn("Could not prune old seen alert ids", error);
  }
}

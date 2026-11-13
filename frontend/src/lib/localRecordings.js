const DB = "johar-recordings";
const STORE = "recs";

function open() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "id" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function run(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
  });
}

// Recordings kept only on this device (IndexedDB). Never uploaded.
export const localRecs = {
  list: async (userId) => {
    try {
      const all = (await run("readonly", (s) => s.getAll())) || [];
      return all.filter((r) => r.userId === userId).sort((a, b) => b.created - a.created);
    } catch {
      return [];
    }
  },
  add: (rec) => run("readwrite", (s) => s.put(rec)),
  remove: (id) => run("readwrite", (s) => s.delete(id)),
  clearUser: async (userId) => {
    const all = (await run("readonly", (s) => s.getAll())) || [];
    await Promise.all(all.filter((r) => r.userId === userId).map((r) => run("readwrite", (s) => s.delete(r.id))));
  },
};

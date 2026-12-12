// Lớp lưu trữ của Chi tiêu: bộ nhớ (kiểm thử) và IndexedDB (cơ sở dữ liệu riêng "quanly-chi-tieu", tách khỏi Kế hoạch).
import { STORES } from './schema.js';

export function memoryAdapter() {
  const data = {}; STORES.forEach((s) => { data[s] = new Map(); });
  return {
    kind: 'memory',
    async all(store) { return [...data[store].values()].map((x) => JSON.parse(JSON.stringify(x))); },
    async put(store, rec) { data[store].set(rec.id, JSON.parse(JSON.stringify(rec))); },
    async del(store, id) { data[store].delete(id); },
    async clear() { STORES.forEach((s) => data[s].clear()); }
  };
}

export function idbAdapter(name = 'quanly-chi-tieu') {
  let dbp = null;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      const rq = indexedDB.open(name, 1);
      rq.onupgradeneeded = () => { const db = rq.result; STORES.forEach((s) => { if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' }); }); };
      rq.onsuccess = () => resolve(rq.result);
      rq.onerror = () => reject(rq.error);
    });
    return dbp;
  }
  const run = (store, mode, fn) => open().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode), os = tx.objectStore(store);
    let out; try { out = fn(os); } catch (e) { reject(e); return; }
    tx.oncomplete = () => resolve(out && 'result' in out ? out.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  }));
  return {
    kind: 'indexeddb',
    all: (store) => run(store, 'readonly', (os) => os.getAll()),
    put: (store, rec) => run(store, 'readwrite', (os) => { os.put(rec); }),
    del: (store, id) => run(store, 'readwrite', (os) => { os.delete(id); }),
    async clear() { for (const s of STORES) await run(s, 'readwrite', (os) => { os.clear(); }); }
  };
}

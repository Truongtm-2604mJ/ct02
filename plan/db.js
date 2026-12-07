// Lớp lưu trữ. Hai bộ nối cùng giao diện: bộ nhớ (dùng cho kiểm thử) và IndexedDB (cơ sở dữ liệu thật trong máy).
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

export function idbAdapter(name = 'quanly-ke-hoach') {
  let dbp = null;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      const rq = indexedDB.open(name, 3);   // bản 2: thêm kho 'diary' (nhật ký); bản 3: thêm kho 'blocks' (khối thời gian); onupgradeneeded chỉ tạo kho còn thiếu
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

/** Xin trình duyệt giữ dữ liệu lâu dài (tránh bị dọn khi máy đầy). Không bắt buộc. */
export async function requestPersist() {
  try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch (e) { return false; }
}

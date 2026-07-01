/* ============================================================
   Solid Xpress Academy — File store
   IndexedDB-backed blob storage for uploaded training materials
   (slides, SOP files, images, videos). There is no backend in
   this build, so uploaded files are stored locally in the
   browser's IndexedDB, keyed by material id. Swap this module
   for Supabase Storage / S3 calls in production — callers only
   depend on put/get/remove/getObjectURL, not on IndexedDB itself.
   ============================================================ */
window.SXA = window.SXA || {};

SXA.filestore = (function () {
  const DB_NAME = "sxa_files_v1";
  const STORE = "files";
  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => { req.result.createObjectStore(STORE); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  function put(key, file) {
    return openDB().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put({ blob: file, name: file.name, type: file.type, size: file.size }, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    }));
  }

  function get(key) {
    return openDB().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    }));
  }

  function remove(key) {
    return openDB().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    }));
  }

  async function getObjectURL(key) {
    const rec = await get(key);
    if (!rec) return null;
    return URL.createObjectURL(rec.blob);
  }

  return { put, get, remove, getObjectURL };
})();

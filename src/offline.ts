export type OfflineAttachment = { id: string; name: string; type: string; size: number; blob: Blob };
export type OfflineMemory = {
  id: string; entry_date: string; title: string | null; body_html: string | null;
  movement_index: number; source_order: number; attachments: OfflineAttachment[]; links?: { id: string; title: string; url: string; media_type: "video" | "music" }[];
};

const DB_NAME = "arquivo-vivo-offline";
const STORE = "pending-memories";
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 2);
    request.onupgradeneeded = () => { const db = request.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" }); if (!db.objectStoreNames.contains("archive-snapshot")) db.createObjectStore("archive-snapshot", { keyPath: "id" }); if (!db.objectStoreNames.contains("archive-files")) db.createObjectStore("archive-files", { keyPath: "id" }); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function getOfflineMemories(): Promise<OfflineMemory[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
    request.onsuccess = () => { db.close(); resolve(request.result as OfflineMemory[]); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}
export async function saveOfflineMemory(memory: OfflineMemory): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(memory);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
export async function removeOfflineMemory(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export type ArchiveSnapshot = { id: "latest"; entries: any[]; media: any[] };
export async function saveArchiveSnapshot(snapshot: ArchiveSnapshot): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("archive-snapshot", "readwrite");
    tx.objectStore("archive-snapshot").put(snapshot);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
export async function getArchiveSnapshot(): Promise<ArchiveSnapshot | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const request = db.transaction("archive-snapshot", "readonly").objectStore("archive-snapshot").get("latest");
    request.onsuccess = () => { db.close(); resolve((request.result as ArchiveSnapshot) || null); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}
export async function saveCachedFile(id: string, blob: Blob, name: string, type: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("archive-files", "readwrite");
    tx.objectStore("archive-files").put({ id, blob, name, type });
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
export async function getCachedFile(id: string): Promise<{ blob: Blob; name: string; type: string } | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const request = db.transaction("archive-files", "readonly").objectStore("archive-files").get(id);
    request.onsuccess = () => { db.close(); resolve(request.result || null); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}

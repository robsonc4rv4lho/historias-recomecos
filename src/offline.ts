export type OfflineAttachment = { id: string; name: string; type: string; size: number; blob: Blob };
export type OfflineMemory = {
  id: string; entry_date: string; title: string | null; body_html: string | null;
  movement_index: number; source_order: number; attachments: OfflineAttachment[]; links?: { id: string; title: string; url: string; media_type: "video" | "music" }[];
};

const DB_NAME = "arquivo-vivo-offline";
const STORE = "pending-memories";
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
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

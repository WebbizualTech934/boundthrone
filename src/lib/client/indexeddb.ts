"use client";

const DB_NAME = "bound-throne-local";
const DB_VERSION = 1;
const DRAFTS_STORE = "drafts";
const ARCHIVES_STORE = "archives";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DRAFTS_STORE)) {
        db.createObjectStore(DRAFTS_STORE, { keyPath: "chatId" });
      }
      if (!db.objectStoreNames.contains(ARCHIVES_STORE)) {
        db.createObjectStore(ARCHIVES_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveDraft(chatId: string, text: string): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction(DRAFTS_STORE, "readwrite");
    tx.objectStore(DRAFTS_STORE).put({
      chatId,
      text,
      updatedAt: new Date().toISOString(),
    });
  } catch {
    // Graceful no-op in restricted browser contexts
  }
}

export async function loadDraft(chatId: string): Promise<string> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(DRAFTS_STORE, "readonly");
      const req = tx.objectStore(DRAFTS_STORE).get(chatId);
      req.onsuccess = () => resolve(req.result?.text || "");
      req.onerror = () => resolve("");
    });
  } catch {
    return "";
  }
}

export interface LocalArchiveEntry {
  id: string;
  savedAt: string;
  label: string;
  payload: unknown;
}

export async function saveLocalArchive(label: string, payload: unknown): Promise<LocalArchiveEntry> {
  const entry: LocalArchiveEntry = {
    id: `archive-${Date.now()}`,
    savedAt: new Date().toISOString(),
    label,
    payload,
  };
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(ARCHIVES_STORE, "readwrite");
    tx.objectStore(ARCHIVES_STORE).put(entry);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return entry;
}

export async function listLocalArchives(): Promise<LocalArchiveEntry[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(ARCHIVES_STORE, "readonly");
      const req = tx.objectStore(ARCHIVES_STORE).getAll();
      req.onsuccess = () => {
        const items = (req.result || []) as LocalArchiveEntry[];
        resolve(items.sort((a, b) => b.savedAt.localeCompare(a.savedAt)));
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function deleteLocalArchive(id: string): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction(ARCHIVES_STORE, "readwrite");
    tx.objectStore(ARCHIVES_STORE).delete(id);
  } catch {
    // ignore
  }
}


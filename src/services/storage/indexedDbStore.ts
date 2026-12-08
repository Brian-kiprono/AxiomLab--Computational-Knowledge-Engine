import type {
  DatasetRecord,
  HistoryEntry,
  SavedComputation,
  UserPreferences,
} from '../../types/computation';

const DB_NAME = 'axiomlab_local_db';
const DB_VERSION = 1;

const STORES = {
  history: 'history',
  saved: 'saved',
  datasets: 'datasets',
  settings: 'settings',
} as const;

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'dark',
  angleUnit: 'rad',
  precision: 10,
  measurementSystem: 'SI',
  locale: 'en-US',
  enableAiExplanations: true,
};

// In-memory fallback for environments without IndexedDB (e.g., SSR/tests)
const memoryStore = {
  history: new Map<string, HistoryEntry>(),
  saved: new Map<string, SavedComputation>(),
  datasets: new Map<string, DatasetRecord>(),
  preferences: { ...DEFAULT_PREFERENCES },
};

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.history)) {
        db.createObjectStore(STORES.history, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.saved)) {
        db.createObjectStore(STORES.saved, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.datasets)) {
        db.createObjectStore(STORES.datasets, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.settings)) {
        db.createObjectStore(STORES.settings, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB.'));
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  if (!hasIndexedDb()) {
    if (storeName === STORES.history) return Array.from(memoryStore.history.values()) as unknown as T[];
    if (storeName === STORES.saved) return Array.from(memoryStore.saved.values()) as unknown as T[];
    if (storeName === STORES.datasets) return Array.from(memoryStore.datasets.values()) as unknown as T[];
    return [];
  }

  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

async function putInStore<T>(storeName: string, record: T): Promise<void> {
  if (!hasIndexedDb()) {
    if (storeName === STORES.history) {
      const item = record as unknown as HistoryEntry;
      memoryStore.history.set(item.id, item);
    } else if (storeName === STORES.saved) {
      const item = record as unknown as SavedComputation;
      memoryStore.saved.set(item.id, item);
    } else if (storeName === STORES.datasets) {
      const item = record as unknown as DatasetRecord;
      memoryStore.datasets.set(item.id, item);
    }
    return;
  }

  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteFromStore(storeName: string, id: string): Promise<void> {
  if (!hasIndexedDb()) {
    if (storeName === STORES.history) memoryStore.history.delete(id);
    if (storeName === STORES.saved) memoryStore.saved.delete(id);
    if (storeName === STORES.datasets) memoryStore.datasets.delete(id);
    return;
  }

  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function clearStore(storeName: string): Promise<void> {
  if (!hasIndexedDb()) {
    if (storeName === STORES.history) memoryStore.history.clear();
    if (storeName === STORES.saved) memoryStore.saved.clear();
    if (storeName === STORES.datasets) memoryStore.datasets.clear();
    return;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export const localWorkspaceStore = {
  async listHistory(): Promise<HistoryEntry[]> {
    const items = await getAllFromStore<HistoryEntry>(STORES.history);
    return items.sort((a, b) => b.timestamp - a.timestamp).slice(0, 200);
  },
  async addHistory(entry: HistoryEntry): Promise<void> {
    await putInStore(STORES.history, entry);
  },
  async removeHistory(id: string): Promise<void> {
    await deleteFromStore(STORES.history, id);
  },
  async clearHistory(): Promise<void> {
    await clearStore(STORES.history);
  },

  async listSaved(): Promise<SavedComputation[]> {
    const items = await getAllFromStore<SavedComputation>(STORES.saved);
    return items.sort((a, b) => b.updatedAt - a.updatedAt);
  },
  async saveComputation(item: SavedComputation): Promise<void> {
    await putInStore(STORES.saved, item);
  },
  async removeSaved(id: string): Promise<void> {
    await deleteFromStore(STORES.saved, id);
  },

  async listDatasets(): Promise<DatasetRecord[]> {
    const items = await getAllFromStore<DatasetRecord>(STORES.datasets);
    return items.sort((a, b) => b.createdAt - a.createdAt);
  },
  async saveDataset(dataset: DatasetRecord): Promise<void> {
    await putInStore(STORES.datasets, dataset);
  },
  async removeDataset(id: string): Promise<void> {
    await deleteFromStore(STORES.datasets, id);
  },

  async getPreferences(): Promise<UserPreferences> {
    if (!hasIndexedDb()) return { ...memoryStore.preferences };
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORES.settings, 'readonly');
        const req = tx.objectStore(STORES.settings).get('preferences');
        req.onsuccess = () => {
          const val = (req.result as { key: string; value: Partial<UserPreferences> } | undefined)?.value;
          resolve({ ...DEFAULT_PREFERENCES, ...(val ?? {}) });
        };
        req.onerror = () => resolve({ ...DEFAULT_PREFERENCES });
      });
    } catch {
      return { ...DEFAULT_PREFERENCES };
    }
  },
  async savePreferences(prefs: UserPreferences): Promise<void> {
    if (!hasIndexedDb()) {
      memoryStore.preferences = { ...prefs };
      return;
    }
    await putInStore(STORES.settings, { key: 'preferences', value: prefs });
  },
};

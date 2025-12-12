const DB_NAME = 'MeowAccDB';
const DB_VERSION = 1;
const STORE_ASSETS = 'assets'; // For large blobs like audio

let dbPromise: Promise<IDBDatabase> | null = null;

/**
 * Initialize IndexedDB database
 * Returns a cached promise to avoid multiple initializations
 */
export const initDB = (): Promise<IDBDatabase> => {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    // Check if IndexedDB is available
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this environment'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_ASSETS)) {
        db.createObjectStore(STORE_ASSETS);
      }
    };

    request.onsuccess = (event) => {
      resolve((event.target as IDBOpenDBRequest).result);
    };

    request.onerror = (event) => {
      const error = (event.target as IDBOpenDBRequest).error;
      console.error("IndexedDB error:", error);
      reject(error);
    };

    request.onblocked = () => {
      console.warn('IndexedDB upgrade blocked - close other tabs with this app');
    };
  });

  return dbPromise;
};

/**
 * Save audio blob to IndexedDB
 * 
 * @param id - Unique identifier for the audio
 * @param blob - Audio blob to save
 * @throws {Error} If save operation fails
 */
export const saveAudio = async (id: string, blob: Blob): Promise<void> => {
  if (!id) {
    throw new Error('Audio ID is required');
  }
  if (!(blob instanceof Blob)) {
    throw new Error('Invalid blob provided');
  }

  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_ASSETS, 'readwrite');
    const store = transaction.objectStore(STORE_ASSETS);
    const request = store.put(blob, id);

    request.onsuccess = () => {
      resolve();
    };

    request.onerror = () => {
      const error = request.error || new Error('Failed to save audio');
      console.error('Error saving audio:', error);
      reject(error);
    };
  });
};

/**
 * Get audio blob from IndexedDB
 * 
 * @param id - Unique identifier for the audio
 * @returns Audio blob if found, undefined otherwise
 * @throws {Error} If retrieval operation fails
 */
export const getAudio = async (id: string): Promise<Blob | undefined> => {
  if (!id) {
    throw new Error('Audio ID is required');
  }

  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_ASSETS, 'readonly');
    const store = transaction.objectStore(STORE_ASSETS);
    const request = store.get(id);

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      const error = request.error || new Error('Failed to get audio');
      console.error('Error getting audio:', error);
      reject(error);
    };
  });
};

/**
 * Delete audio from IndexedDB
 * 
 * @param id - Unique identifier for the audio
 * @throws {Error} If deletion operation fails
 */
export const clearAudio = async (id: string): Promise<void> => {
  if (!id) {
    throw new Error('Audio ID is required');
  }

  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_ASSETS, 'readwrite');
    const store = transaction.objectStore(STORE_ASSETS);
    const request = store.delete(id);
    
    request.onsuccess = () => {
      resolve();
    };

    request.onerror = () => {
      const error = request.error || new Error('Failed to delete audio');
      console.error('Error deleting audio:', error);
      reject(error);
    };
  });
};

/**
 * Check if audio exists in IndexedDB
 * 
 * @param id - Unique identifier for the audio
 * @returns True if audio exists, false otherwise
 */
export const hasAudio = async (id: string): Promise<boolean> => {
  if (!id) {
    return false;
  }

  try {
    const blob = await getAudio(id);
    return blob !== undefined;
  } catch {
    return false;
  }
};

/**
 * Get all audio IDs stored in IndexedDB
 * 
 * @returns Array of audio IDs
 */
export const getAllAudioIds = async (): Promise<string[]> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_ASSETS, 'readonly');
    const store = transaction.objectStore(STORE_ASSETS);
    const request = store.getAllKeys();

    request.onsuccess = () => {
      resolve(request.result as string[]);
    };

    request.onerror = () => {
      const error = request.error || new Error('Failed to get audio IDs');
      console.error('Error getting audio IDs:', error);
      reject(error);
    };
  });
};

/**
 * Clear all audio from IndexedDB
 * Use with caution - this will delete all stored audio
 */
export const clearAllAudio = async (): Promise<void> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_ASSETS, 'readwrite');
    const store = transaction.objectStore(STORE_ASSETS);
    const request = store.clear();

    request.onsuccess = () => {
      resolve();
    };

    request.onerror = () => {
      const error = request.error || new Error('Failed to clear all audio');
      console.error('Error clearing all audio:', error);
      reject(error);
    };
  });
};

/**
 * Get total size of all audio stored in IndexedDB
 * 
 * @returns Total size in bytes
 */
export const getTotalAudioSize = async (): Promise<number> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_ASSETS, 'readonly');
    const store = transaction.objectStore(STORE_ASSETS);
    const request = store.getAll();

    request.onsuccess = () => {
      const blobs = request.result as Blob[];
      const totalSize = blobs.reduce((sum, blob) => sum + blob.size, 0);
      resolve(totalSize);
    };

    request.onerror = () => {
      const error = request.error || new Error('Failed to get total audio size');
      console.error('Error getting total audio size:', error);
      reject(error);
    };
  });
};

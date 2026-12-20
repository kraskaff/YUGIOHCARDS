/**
 * CardCacheManager
 * Handles local persistence of card metadata.
 *
 * The full catalog is far larger than the pre-2010 subset the app started with
 * and does not fit in localStorage, so IndexedDB is the primary backend with
 * localStorage and an in-memory copy as progressively smaller fallbacks.
 */

/** Bump to invalidate every persisted catalog after a schema or scope change. */
export const CACHE_SCHEMA_VERSION = 2;

/** Key written by the pre-2010-only build; superseded by the full catalog. */
export const LEGACY_STORAGE_KEY = 'ygo_cards_pre_2010';

export class CardCacheManager {
  constructor(storageKey = 'ygo_cards_v2') {
    this.storageKey = storageKey;
    this.memoryCache = null;
    this.dbName = 'YgoCardDatabase';
    this.storeName = 'cards';
    this.recordKey = 'catalog';
  }

  _hasIndexedDb() {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  }

  _openDb() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, CACHE_SCHEMA_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          db.createObjectStore(this.storeName);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('IndexedDB upgrade blocked'));
    });
  }

  async _withStore(mode, action) {
    const db = await this._openDb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(this.storeName, mode);
        const store = tx.objectStore(this.storeName);
        const request = action(store);
        tx.onabort = () => reject(tx.error);
        tx.onerror = () => reject(tx.error);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } finally {
      db.close();
    }
  }

  /**
   * Save an array of card objects to cache.
   * @param {Array} cards
   */
  async saveCards(cards) {
    this.memoryCache = cards;
    const payload = { version: CACHE_SCHEMA_VERSION, savedAt: Date.now(), cards };

    if (this._hasIndexedDb()) {
      try {
        await this._withStore('readwrite', (store) => store.put(payload, this.recordKey));
        // The catalog now lives in IndexedDB; a stale localStorage copy would
        // only waste the much smaller quota available there.
        this._removeLocalStorageKey(this.storageKey);
        return;
      } catch (e) {
        console.warn('IndexedDB save failed, falling back to localStorage:', e);
      }
    }

    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(this.storageKey, JSON.stringify(payload));
      }
    } catch (e) {
      console.warn('Storage save failed, using memory cache fallback:', e);
    }
  }

  /**
   * Retrieve cached card objects. Payloads written by an older schema version
   * are ignored so a scope change cannot serve a stale, partial catalog.
   * @returns {Promise<Array|null>}
   */
  async getCards() {
    if (this.memoryCache) {
      return this.memoryCache;
    }

    if (this._hasIndexedDb()) {
      try {
        const stored = await this._withStore('readonly', (store) => store.get(this.recordKey));
        const cards = this._unwrap(stored);
        if (cards) {
          this.memoryCache = cards;
          return cards;
        }
      } catch (e) {
        console.warn('IndexedDB get failed, falling back to localStorage:', e);
      }
    }

    try {
      if (typeof localStorage !== 'undefined') {
        const stored = localStorage.getItem(this.storageKey);
        if (stored) {
          const cards = this._unwrap(JSON.parse(stored));
          if (cards) {
            this.memoryCache = cards;
            return cards;
          }
        }
      }
    } catch (e) {
      console.warn('Storage get failed, using memory cache fallback:', e);
    }

    return null;
  }

  _unwrap(stored) {
    if (!stored) return null;
    // Tolerate the pre-versioning shape, which stored a bare array.
    if (Array.isArray(stored)) return null;
    if (stored.version !== CACHE_SCHEMA_VERSION) return null;
    return Array.isArray(stored.cards) && stored.cards.length > 0 ? stored.cards : null;
  }

  _removeLocalStorageKey(key) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
    } catch (e) {
      // Storage is unavailable; nothing to reclaim.
    }
  }

  /**
   * Reads the catalog written by the pre-2010-only build, if it is still there.
   * Kept as an offline stopgap: a stale pre-2010 catalog beats dropping the user
   * down to the six-card bundled sample when the network is unreachable.
   * @returns {Array|null}
   */
  readLegacyCache() {
    try {
      if (typeof localStorage === 'undefined') return null;
      const stored = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!stored) return null;
      const parsed = JSON.parse(stored);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  /**
   * Drops the catalog written by the pre-2010-only build. That payload is
   * several megabytes of a now-superseded scope. Only call it once the full
   * catalog has been stored, so it is never discarded before its replacement
   * actually exists.
   */
  discardLegacyCache() {
    this._removeLocalStorageKey(LEGACY_STORAGE_KEY);
  }

  /**
   * Clear cached card data.
   */
  async clearCache() {
    this.memoryCache = null;

    if (this._hasIndexedDb()) {
      try {
        await this._withStore('readwrite', (store) => store.delete(this.recordKey));
      } catch (e) {
        console.warn('IndexedDB clear failed:', e);
      }
    }

    this._removeLocalStorageKey(this.storageKey);
  }
}

/**
 * Convenience helper functions
 */
const defaultCacheManager = new CardCacheManager();

export async function saveCardsToCache(cards) {
  return defaultCacheManager.saveCards(cards);
}

export async function getCachedCards() {
  return defaultCacheManager.getCards();
}

export async function clearCardCache() {
  return defaultCacheManager.clearCache();
}

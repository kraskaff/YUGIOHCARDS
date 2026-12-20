import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CardCacheManager } from '../../src/api/cardCache.js';

describe('CardCacheManager', () => {
  let cacheManager;

  beforeEach(() => {
    cacheManager = new CardCacheManager('test-storage-key');
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  it('should store and retrieve card array from cache', async () => {
    const mockCards = [
      { id: 101, name: 'Red-Eyes Black Dragon' },
      { id: 102, name: 'Dark Magician' }
    ];

    await cacheManager.saveCards(mockCards);
    const retrieved = await cacheManager.getCards();

    expect(retrieved).toEqual(mockCards);
  });

  it('should return null when cache is empty', async () => {
    const retrieved = await cacheManager.getCards();
    expect(retrieved).toBeNull();
  });

  it('should clear cache successfully', async () => {
    const mockCards = [{ id: 101, name: 'Red-Eyes Black Dragon' }];
    await cacheManager.saveCards(mockCards);
    
    await cacheManager.clearCache();
    const retrieved = await cacheManager.getCards();

    expect(retrieved).toBeNull();
  });

  it('should fall back to memory cache if localStorage throws error', async () => {
    const mockCards = [{ id: 201, name: 'Exodia the Forbidden One' }];

    // Mock localStorage.setItem to throw
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    await cacheManager.saveCards(mockCards);
    const retrieved = await cacheManager.getCards();

    expect(retrieved).toEqual(mockCards);
    setItemSpy.mockRestore();
  });
});

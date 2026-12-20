import { describe, it, expect, beforeEach, vi } from 'vitest';
import { FavoritesManager } from '../../src/api/favoritesManager.js';

describe('FavoritesManager', () => {
  let favManager;
  const TEST_KEY = 'test_fav_key';

  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    favManager = new FavoritesManager(TEST_KEY);
  });

  it('should toggle favorite state and persist IDs', () => {
    expect(favManager.isFavorite(101)).toBe(false);

    // Toggle ON
    const stateOn = favManager.toggleFavorite(101);
    expect(stateOn).toBe(true);
    expect(favManager.isFavorite(101)).toBe(true);
    expect(favManager.getFavoriteIds()).toEqual([101]);

    // Toggle OFF
    const stateOff = favManager.toggleFavorite(101);
    expect(stateOff).toBe(false);
    expect(favManager.isFavorite(101)).toBe(false);
    expect(favManager.getFavoriteIds()).toEqual([]);
  });

  it('should support string and numeric card IDs consistently', () => {
    favManager.toggleFavorite('101');
    expect(favManager.isFavorite(101)).toBe(true);
    expect(favManager.isFavorite('101')).toBe(true);
    expect(favManager.getFavoriteIds()).toEqual([101]);
  });

  it('should load favorites from localStorage on initialization', () => {
    favManager.toggleFavorite(101);
    favManager.toggleFavorite(202);

    // Create a new instance pointing to same key
    const newManager = new FavoritesManager(TEST_KEY);
    expect(newManager.isFavorite(101)).toBe(true);
    expect(newManager.isFavorite(202)).toBe(true);
    expect(newManager.getFavoriteIds()).toEqual([101, 202]);
  });

  it('should sort cards placing favorited cards at top', () => {
    favManager.toggleFavorite(202);
    const cards = [
      { id: 101, name: 'Alpha' },
      { id: 202, name: 'Beta' },
      { id: 303, name: 'Gamma' }
    ];

    const sorted = favManager.sortCards(cards);
    expect(sorted[0].id).toBe(202);
    expect(sorted.map(c => c.id)).toEqual([202, 101, 303]);
  });

  it('should clear all favorites', () => {
    favManager.toggleFavorite(101);
    favManager.toggleFavorite(202);
    expect(favManager.getFavoriteIds().length).toBe(2);

    favManager.clear();
    expect(favManager.getFavoriteIds()).toEqual([]);
    expect(favManager.isFavorite(101)).toBe(false);

    // Verify localStorage was cleared
    const newManager = new FavoritesManager(TEST_KEY);
    expect(newManager.getFavoriteIds()).toEqual([]);
  });

  it('should handle localStorage errors gracefully', () => {
    const getItemSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Storage access denied');
    });

    const errorManager = new FavoritesManager('error_key');
    expect(errorManager.getFavoriteIds()).toEqual([]);

    getItemSpy.mockRestore();
  });
});

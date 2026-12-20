/**
 * FavoritesManager - Manages favorited card IDs with localStorage persistence.
 */
export class FavoritesManager {
  constructor(storageKey = 'ygo_favorite_card_ids') {
    this.storageKey = storageKey;
    this.favoriteSet = new Set(this.loadFromStorage());
  }

  loadFromStorage() {
    try {
      if (typeof localStorage !== 'undefined') {
        const stored = localStorage.getItem(this.storageKey);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            return parsed.map(id => Number(id)).filter(id => !isNaN(id));
          }
        }
      }
    } catch (e) {
      console.warn('LocalStorage error loading favorites:', e);
    }
    return [];
  }

  saveToStorage() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(this.storageKey, JSON.stringify(Array.from(this.favoriteSet)));
      }
    } catch (e) {
      console.warn('LocalStorage error saving favorites:', e);
    }
  }

  isFavorite(cardId) {
    if (cardId === null || cardId === undefined) return false;
    return this.favoriteSet.has(Number(cardId));
  }

  toggleFavorite(cardId) {
    if (cardId === null || cardId === undefined) return false;
    const id = Number(cardId);
    if (isNaN(id)) return false;

    if (this.favoriteSet.has(id)) {
      this.favoriteSet.delete(id);
    } else {
      this.favoriteSet.add(id);
    }
    this.saveToStorage();
    return this.isFavorite(id);
  }

  getFavoriteIds() {
    return Array.from(this.favoriteSet);
  }

  clear() {
    this.favoriteSet.clear();
    this.saveToStorage();
  }

  sortCards(cards = []) {
    return [...cards].sort((a, b) => {
      const aFav = this.isFavorite(a.id) ? 1 : 0;
      const bFav = this.isFavorite(b.id) ? 1 : 0;
      return bFav - aFav; // Favorited cards first
    });
  }
}

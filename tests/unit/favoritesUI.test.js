import { describe, it, expect, beforeEach, vi } from 'vitest';
import { FavoritesManager } from '../../src/api/favoritesManager.js';
import { filterCards, renderCatalog } from '../../src/ui/catalogUI.js';
import { openInspectorModal, setupInspectorListeners } from '../../src/ui/inspectorUI.js';

const mockCards = [
  {
    id: 101,
    name: 'Dark Magician',
    type: 'Normal Monster',
    attribute: 'DARK',
    card_images: [{ image_url_small: 'dm.jpg' }]
  },
  {
    id: 202,
    name: 'Blue-Eyes White Dragon',
    type: 'Normal Monster',
    attribute: 'LIGHT',
    card_images: [{ image_url_small: 'bewd.jpg' }]
  },
  {
    id: 303,
    name: 'Monster Reborn',
    type: 'Spell Card',
    card_images: [{ image_url_small: 'mr.jpg' }]
  }
];

describe('Favorites UI Integration', () => {
  let favManager;

  beforeEach(() => {
    favManager = new FavoritesManager('test_fav_ui_key');
    favManager.clear();
  });

  describe('filterCards with favorites', () => {
    it('should filter cards when type is set to favorites', () => {
      favManager.toggleFavorite(202);

      const favOnly = filterCards(mockCards, {
        type: 'favorites',
        favoritesManager: favManager
      });

      expect(favOnly).toHaveLength(1);
      expect(favOnly[0].id).toBe(202);
    });

    it('should return empty list when no cards are favorited', () => {
      const favOnly = filterCards(mockCards, {
        type: 'favorites',
        favoritesManager: favManager
      });

      expect(favOnly).toHaveLength(0);
    });
  });

  describe('renderCatalog with favorites', () => {
    it('should render star buttons and sort favorited cards to the top', () => {
      favManager.toggleFavorite(303); // Favoriting third card (Monster Reborn)

      const container = document.createElement('div');
      renderCatalog(container, mockCards, vi.fn(), favManager, vi.fn());

      const items = container.querySelectorAll('.card-item');
      expect(items).toHaveLength(3);

      // First item rendered should be the favorited card (ID 303)
      expect(items[0].getAttribute('data-card-id')).toBe('303');
      expect(items[0].querySelector('.fav-star-btn').classList.contains('active')).toBe(true);
      expect(items[0].querySelector('.fav-star-btn').textContent).toBe('★');

      // Unfavorited item
      expect(items[1].querySelector('.fav-star-btn').classList.contains('active')).toBe(false);
      expect(items[1].querySelector('.fav-star-btn').textContent).toBe('☆');
    });

    it('should toggle favorite state when star button is clicked on card item', () => {
      const container = document.createElement('div');
      const onFavToggle = vi.fn();
      const onCardClick = vi.fn();

      renderCatalog(container, mockCards, onCardClick, favManager, onFavToggle);

      const firstStarBtn = container.querySelector('.fav-star-btn');
      expect(favManager.isFavorite(mockCards[0].id)).toBe(false);

      firstStarBtn.click();

      expect(favManager.isFavorite(mockCards[0].id)).toBe(true);
      expect(onFavToggle).toHaveBeenCalledWith(mockCards[0], true);
      // Card click callback should not be called due to stopPropagation
      expect(onCardClick).not.toHaveBeenCalled();
    });
  });

  describe('inspectorUI modal with favorites', () => {
    let modalEl, favBtnEl;

    beforeEach(() => {
      document.body.innerHTML = `
        <div id="inspector-modal" class="modal hidden">
          <button id="btn-favorite" class="btn-favorite">☆ Add to Favorites</button>
          <h2 id="inspect-card-name"></h2>
          <div class="badges" id="inspect-card-badges"></div>
          <div class="stats-row" id="inspect-card-stats"></div>
          <p class="desc" id="inspect-card-desc"></p>
        </div>
      `;
      modalEl = document.getElementById('inspector-modal');
      favBtnEl = document.getElementById('btn-favorite');
    });

    it('should display favorite state when modal opens', () => {
      favManager.toggleFavorite(101);

      openInspectorModal({
        modalEl,
        card: mockCards[0],
        favoritesManager: favManager,
        favBtnEl
      });

      expect(favBtnEl.textContent).toBe('★ Favorited');
      expect(favBtnEl.classList.contains('active')).toBe(true);
    });

    it('should toggle favorite status when modal favorite button is clicked', () => {
      const onFavToggle = vi.fn();

      setupInspectorListeners({
        modalEl,
        favBtnEl,
        favoritesManager: favManager,
        onFavoriteToggle: onFavToggle
      });

      openInspectorModal({
        modalEl,
        card: mockCards[0],
        favoritesManager: favManager,
        favBtnEl
      });

      expect(favManager.isFavorite(101)).toBe(false);

      favBtnEl.click();

      expect(favManager.isFavorite(101)).toBe(true);
      expect(favBtnEl.textContent).toBe('★ Favorited');
      expect(favBtnEl.classList.contains('active')).toBe(true);
      expect(onFavToggle).toHaveBeenCalledWith(mockCards[0], true);
    });
  });
});

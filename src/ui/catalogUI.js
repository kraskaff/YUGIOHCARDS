import { getCardReleaseYear } from '../api/ygoApi.js';

/**
 * Filters array of card objects according to filter state.
 *
 * @param {Array<Object>} cards
 * @param {Object} options
 * @param {string} [options.search=''] - Search term for card name or description
 * @param {string} [options.type='all'] - Card category filter ('all', 'favorites', 'monster', 'spell', 'trap')
 * @param {string} [options.attribute='all'] - Card attribute filter ('all', 'DARK', 'LIGHT', etc.)
 * @param {string|number} [options.yearFrom='all'] - Earliest TCG release year, inclusive
 * @param {string|number} [options.yearTo='all'] - Latest TCG release year, inclusive
 * @param {Object} [options.favoritesManager] - FavoritesManager instance for checking favorites
 * @param {Function} [options.isFavorite] - Optional fallback function checking if card ID is favorite
 * @returns {Array<Object>} Filtered cards
 */
export function filterCards(cards = [], options = {}) {
  const search = (options.search || '').trim().toLowerCase();
  const typeFilter = (options.type || 'all').toLowerCase();
  const attributeFilter = (options.attribute || 'all').toUpperCase();
  const favManager = options.favoritesManager;

  const yearFrom = parseYearBound(options.yearFrom);
  const yearTo = parseYearBound(options.yearTo);

  return cards.filter(card => {
    if (!card) return false;

    // Release year range. Cards with no TCG date (OCG-only printings, some
    // promos) cannot be placed on the timeline, so an active bound excludes
    // them rather than guessing a year for them.
    if (yearFrom !== null || yearTo !== null) {
      const year = getCardReleaseYear(card);
      if (year === null) return false;
      if (yearFrom !== null && year < yearFrom) return false;
      if (yearTo !== null && year > yearTo) return false;
    }

    // Search query match
    if (search) {
      const nameMatch = card.name && card.name.toLowerCase().includes(search);
      const descMatch = card.desc && card.desc.toLowerCase().includes(search);
      if (!nameMatch && !descMatch) {
        return false;
      }
    }

    // Type filter match
    if (typeFilter === 'favorites') {
      const isFav = favManager ? favManager.isFavorite(card.id) : (options.isFavorite ? options.isFavorite(card.id) : false);
      if (!isFav) {
        return false;
      }
    } else if (typeFilter !== 'all') {
      const cardType = (card.type || '').toLowerCase();
      if (!cardType.includes(typeFilter)) {
        return false;
      }
    }

    // Attribute filter match
    if (attributeFilter !== 'ALL') {
      const cardAttribute = (card.attribute || '').toUpperCase();
      if (cardAttribute !== attributeFilter) {
        return false;
      }
    }

    return true;
  });
}

/** Normalizes a year select value to a number, or null when unset. */
function parseYearBound(value) {
  if (value === undefined || value === null || value === '' || value === 'all') return null;
  const year = Number(value);
  return Number.isFinite(year) ? year : null;
}

/**
 * Renders card items in the catalog container grid.
 * 
 * @param {HTMLElement} container - The DOM element holding the grid
 * @param {Array<Object>} cards - List of card objects to render
 * @param {Function} [onCardClick] - Callback function when a card is clicked
 * @param {Object} [favoritesManager] - FavoritesManager instance
 * @param {Function} [onFavoriteToggle] - Callback function when favorite star is toggled
 * @param {Object} [options]
 * @param {number} [options.limit=Infinity] - Max cards to place in the DOM
 * @param {Function} [options.onLoadMore] - Invoked by the "Load more" control
 * @returns {{rendered: number, total: number}}
 */
export function renderCatalog(container, cards = [], onCardClick = () => {}, favoritesManager = null, onFavoriteToggle = null, options = {}) {
  if (!container) return { rendered: 0, total: 0 };
  container.innerHTML = '';

  if (!cards || cards.length === 0) {
    const emptyEl = document.createElement('div');
    emptyEl.className = 'empty-catalog';
    emptyEl.textContent = 'No cards match your current search and filter criteria.';
    container.appendChild(emptyEl);
    return { rendered: 0, total: 0 };
  }

  let sortedCards = cards;
  if (favoritesManager && typeof favoritesManager.sortCards === 'function') {
    sortedCards = favoritesManager.sortCards(cards);
  }

  // The full catalog is far too large to place in the DOM in one pass, so only
  // a window of it is rendered and the rest is revealed on demand.
  const limit = Number.isFinite(options.limit) && options.limit > 0 ? options.limit : Infinity;
  const visibleCards = limit === Infinity ? sortedCards : sortedCards.slice(0, limit);

  const fragment = document.createDocumentFragment();

  visibleCards.forEach(card => {
    const cardEl = document.createElement('div');
    cardEl.className = 'card-item';
    cardEl.setAttribute('data-card-id', card.id);

    const isFav = favoritesManager ? favoritesManager.isFavorite(card.id) : false;

    const imgUrl = card.card_images?.[0]?.image_url_small || 
                   card.card_images?.[0]?.image_url || 
                   'https://images.ygoprodeck.com/images/cards_small/46986414.jpg';

    const rawType = card.type || 'Card';

    cardEl.innerHTML = `
      <button class="fav-star-btn ${isFav ? 'active' : ''}" aria-label="Toggle favorite" data-card-id="${card.id}">${isFav ? '★' : '☆'}</button>
      <img src="${imgUrl}" alt="${card.name || 'Yu-Gi-Oh Card'}" loading="lazy" />
      <div class="card-info">
        <div class="card-name" title="${card.name || ''}">${card.name || 'Unknown Card'}</div>
        <div class="card-meta">
          <span class="card-type-badge">${rawType}</span>
          ${card.attribute ? `<span>${card.attribute}</span>` : ''}
        </div>
      </div>
    `;

    const favStarBtn = cardEl.querySelector('.fav-star-btn');
    if (favStarBtn) {
      favStarBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (favoritesManager) {
          const newState = favoritesManager.toggleFavorite(card.id);
          favStarBtn.classList.toggle('active', newState);
          favStarBtn.textContent = newState ? '★' : '☆';
          if (typeof onFavoriteToggle === 'function') {
            onFavoriteToggle(card, newState);
          }
        }
      });
    }

    cardEl.addEventListener('click', () => onCardClick(card));
    fragment.appendChild(cardEl);
  });

  container.appendChild(fragment);

  const remaining = sortedCards.length - visibleCards.length;
  if (remaining > 0) {
    const loadMoreEl = document.createElement('button');
    loadMoreEl.className = 'catalog-load-more';
    loadMoreEl.type = 'button';
    loadMoreEl.textContent = `Load more (${remaining} remaining)`;
    loadMoreEl.addEventListener('click', () => {
      if (typeof options.onLoadMore === 'function') options.onLoadMore();
    });
    container.appendChild(loadMoreEl);
  }

  return { rendered: visibleCards.length, total: sortedCards.length };
}

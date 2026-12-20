import './style.css';
import { fetchFullCatalog, getFallbackCards, getAvailableYears } from './api/ygoApi.js';
import { CardCacheManager } from './api/cardCache.js';
import { FavoritesManager } from './api/favoritesManager.js';
import { CardSceneManager } from './three/cardScene.js';
import { renderCatalog, filterCards } from './ui/catalogUI.js';
import { openInspectorModal, setupInspectorListeners } from './ui/inspectorUI.js';
import { TierListTournament } from './ui/tierListUI.js';

/** Cards placed in the DOM per page; the full catalog is too large to render at once. */
const CATALOG_PAGE_SIZE = 200;

let allCards = [];
let visibleLimit = CATALOG_PAGE_SIZE;
const cacheManager = new CardCacheManager();
const favoritesManager = new FavoritesManager();
let cardScene = null;
let tierTournament = null;

const catalogGrid = document.getElementById('catalog-grid');
const searchInput = document.getElementById('search-input');
const typeFilter = document.getElementById('type-filter');
const attributeFilter = document.getElementById('attribute-filter');
const yearFromFilter = document.getElementById('year-from');
const yearToFilter = document.getElementById('year-to');
const yearResetBtn = document.getElementById('year-reset');
const catalogCountEl = document.getElementById('catalog-count');
const eraBadgeEl = document.getElementById('era-badge');

const modal = document.getElementById('inspector-modal');
const canvasContainer = document.getElementById('canvas-container');
const btnCloseModal = document.getElementById('btn-close-modal');
const modalCloseBackdrop = document.getElementById('modal-close');
const raritySelect = document.getElementById('rarity-override');
const btnFavorite = document.getElementById('btn-favorite');
const btnTierBattle = document.getElementById('btn-tier-battle');
const favCounterBadge = document.getElementById('fav-counter-badge');
const tierModalEl = document.getElementById('tier-list-modal');

async function init() {
  if (catalogCountEl) catalogCountEl.textContent = 'Loading card catalog…';

  await loadCatalog();
  populateYearFilters();

  if (tierModalEl) {
    tierTournament = new TierListTournament({
      modalEl: tierModalEl,
      getFavoriteCards: () => {
        const favIds = new Set(favoritesManager.getFavoriteIds());
        return allCards.filter((c) => favIds.has(c.id));
      },
      onInspectCard: (card) => {
        const scene = getActiveCardScene();
        openInspectorModal({
          modalEl: modal,
          card,
          sceneManager: scene,
          raritySelectEl: raritySelect,
          favoritesManager,
          favBtnEl: btnFavorite
        });
      }
    });
  }

  updateAndRenderCatalog();
  setupEventListeners();
}

/**
 * Loads the catalog, degrading in a defined order: current cache, then network,
 * then the superseded pre-2010 cache, then the bundled sample. The legacy cache
 * is only discarded once the full catalog has actually been stored.
 */
async function loadCatalog() {
  try {
    const cached = await cacheManager.getCards();
    if (cached && Array.isArray(cached) && cached.length > 0) {
      allCards = cached;
      setEraBadge('ALL ERAS');
      return;
    }
  } catch (err) {
    console.warn('Cache read failed:', err);
  }

  try {
    allCards = await fetchFullCatalog();
    await cacheManager.saveCards(allCards);
    cacheManager.discardLegacyCache();
    setEraBadge('ALL ERAS');
    return;
  } catch (err) {
    console.warn('Full catalog fetch failed:', err);
  }

  const legacy = cacheManager.readLegacyCache();
  if (legacy) {
    allCards = legacy;
    setEraBadge('OFFLINE · PRE-2010 CACHE');
    return;
  }

  allCards = getFallbackCards();
  setEraBadge('OFFLINE · SAMPLE');
}

function setEraBadge(text) {
  if (eraBadgeEl) eraBadgeEl.textContent = text;
}

function getActiveCardScene() {
  if (!cardScene && canvasContainer) {
    cardScene = new CardSceneManager(canvasContainer);
  }
  return cardScene;
}

function updateTierBattleButton() {
  const favIds = favoritesManager.getFavoriteIds();
  const count = favIds.length;

  if (btnTierBattle) {
    if (count >= 20) {
      btnTierBattle.classList.add('ready');
      btnTierBattle.innerHTML = `🏆 Tier List Battle Ready! <span class="counter-badge active">${count} Cards</span>`;
    } else {
      btnTierBattle.classList.remove('ready');
      btnTierBattle.innerHTML = `⚔️ Tier List Battle <span class="counter-badge">${count} / 20</span>`;
    }
  }
}

/**
 * Fills both year selects from the release years actually present in the
 * catalog, so the range can never offer a year with no cards behind it.
 */
function populateYearFilters() {
  const years = getAvailableYears(allCards);
  if (years.length === 0) return;

  for (const [select, label] of [[yearFromFilter, 'From'], [yearToFilter, 'To']]) {
    if (!select) continue;
    const previous = select.value;
    select.innerHTML = '';

    const anyOption = document.createElement('option');
    anyOption.value = 'all';
    anyOption.textContent = `${label}: any`;
    select.appendChild(anyOption);

    for (const year of [...years].reverse()) {
      const option = document.createElement('option');
      option.value = String(year);
      option.textContent = String(year);
      select.appendChild(option);
    }

    if (previous && [...select.options].some((option) => option.value === previous)) {
      select.value = previous;
    }
  }
}

/** Keeps the range coherent by pushing the other bound when they cross. */
function reconcileYearBounds(changedSelect) {
  if (!yearFromFilter || !yearToFilter) return;
  const from = yearFromFilter.value;
  const to = yearToFilter.value;
  if (from === 'all' || to === 'all') return;
  if (Number(from) <= Number(to)) return;

  if (changedSelect === yearFromFilter) {
    yearToFilter.value = from;
  } else {
    yearFromFilter.value = to;
  }
}

function getFilteredCards() {
  return filterCards(allCards, {
    search: searchInput ? searchInput.value : '',
    type: typeFilter ? typeFilter.value : 'all',
    attribute: attributeFilter ? attributeFilter.value : 'all',
    yearFrom: yearFromFilter ? yearFromFilter.value : 'all',
    yearTo: yearToFilter ? yearToFilter.value : 'all',
    favoritesManager
  });
}

function updateAndRenderCatalog() {
  const filtered = getFilteredCards();

  const { rendered } = renderCatalog(
    catalogGrid,
    filtered,
    (card) => {
      const scene = getActiveCardScene();
      openInspectorModal({
        modalEl: modal,
        card,
        sceneManager: scene,
        raritySelectEl: raritySelect,
        favoritesManager,
        favBtnEl: btnFavorite
      });
    },
    favoritesManager,
    () => {
      updateAndRenderCatalog();
    },
    {
      limit: visibleLimit,
      onLoadMore: () => {
        visibleLimit += CATALOG_PAGE_SIZE;
        updateAndRenderCatalog();
      }
    }
  );

  if (catalogCountEl) {
    const shown = rendered < filtered.length ? `${rendered} of ${filtered.length}` : String(filtered.length);
    catalogCountEl.textContent = `Showing ${shown} — ${allCards.length} cards in catalog`;
  }

  updateTierBattleButton();
}

function setupEventListeners() {
  // Any filter change restarts paging, otherwise a narrowed result set would
  // keep the previous page window and appear to show too much.
  const handleFilterChange = () => {
    visibleLimit = CATALOG_PAGE_SIZE;
    updateAndRenderCatalog();
  };

  if (searchInput) searchInput.addEventListener('input', handleFilterChange);
  if (typeFilter) typeFilter.addEventListener('change', handleFilterChange);
  if (attributeFilter) attributeFilter.addEventListener('change', handleFilterChange);

  for (const select of [yearFromFilter, yearToFilter]) {
    if (!select) continue;
    select.addEventListener('change', () => {
      reconcileYearBounds(select);
      handleFilterChange();
    });
  }

  if (yearResetBtn) {
    yearResetBtn.addEventListener('click', () => {
      if (yearFromFilter) yearFromFilter.value = 'all';
      if (yearToFilter) yearToFilter.value = 'all';
      handleFilterChange();
    });
  }

  if (btnTierBattle) {
    btnTierBattle.addEventListener('click', () => {
      if (tierTournament) {
        tierTournament.start();
      }
    });
  }

  setupInspectorListeners({
    modalEl: modal,
    closeBtnEl: btnCloseModal,
    backdropEl: modalCloseBackdrop,
    raritySelectEl: raritySelect,
    favBtnEl: btnFavorite,
    favoritesManager,
    getSceneManager: () => cardScene,
    onFavoriteToggle: () => {
      updateAndRenderCatalog();
    }
  });
}

// Bootstrap on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

import { soundManager } from '../audio/soundManager.js';
import { getRarityShaderType } from '../three/shaders/holoShaders.js';

/**
 * Opens the 3D card inspector modal and renders card details.
 * 
 * @param {Object} options
 * @param {HTMLElement} options.modalEl - Inspector modal root container
 * @param {Object} options.card - Card data object
 * @param {Object} [options.sceneManager] - CardSceneManager instance
 * @param {HTMLElement} [options.raritySelectEl] - Rarity override select element
 * @param {Object} [options.favoritesManager] - FavoritesManager instance
 * @param {HTMLElement} [options.favBtnEl] - Modal favorite button element
 */
export function openInspectorModal({ modalEl, card, sceneManager, raritySelectEl, favoritesManager, favBtnEl }) {
  if (!modalEl || !card) return;

  modalEl._currentCard = card;
  modalEl.classList.remove('hidden');
  soundManager.playCardFlip();

  // Name
  const nameEl = modalEl.querySelector('#inspect-card-name');
  if (nameEl) nameEl.textContent = card.name || 'Unknown Card';

  // Favorite button state
  const favBtn = favBtnEl || modalEl.querySelector('#btn-favorite');
  if (favBtn) {
    const isFav = favoritesManager ? favoritesManager.isFavorite(card.id) : false;
    favBtn.textContent = isFav ? '★ Favorited' : '☆ Add to Favorites';
    favBtn.classList.toggle('active', Boolean(isFav));
  }

  // Badges
  const badgesEl = modalEl.querySelector('#inspect-card-badges');
  if (badgesEl) {
    badgesEl.innerHTML = '';
    const rawType = card.type || 'Card';
    let typeClass = 'badge-tag';
    if (rawType.toLowerCase().includes('monster')) typeClass += ' monster';
    else if (rawType.toLowerCase().includes('spell')) typeClass += ' spell';
    else if (rawType.toLowerCase().includes('trap')) typeClass += ' trap';

    const typeBadge = document.createElement('span');
    typeBadge.className = typeClass;
    typeBadge.textContent = rawType;
    badgesEl.appendChild(typeBadge);

    if (card.attribute) {
      const attrBadge = document.createElement('span');
      attrBadge.className = 'badge-tag';
      attrBadge.textContent = card.attribute;
      badgesEl.appendChild(attrBadge);
    }

    if (card.race) {
      const raceBadge = document.createElement('span');
      raceBadge.className = 'badge-tag';
      raceBadge.textContent = card.race;
      badgesEl.appendChild(raceBadge);
    }
  }

  // Stats (ATK / DEF / Level)
  const statsEl = modalEl.querySelector('#inspect-card-stats');
  if (statsEl) {
    statsEl.innerHTML = '';
    if (card.type && card.type.toLowerCase().includes('monster')) {
      if (card.level !== undefined) {
        const levelStat = document.createElement('div');
        levelStat.className = 'stat-item';
        levelStat.textContent = `Level ${card.level}`;
        statsEl.appendChild(levelStat);
      }
      if (card.atk !== undefined) {
        const atkStat = document.createElement('div');
        atkStat.className = 'stat-item';
        atkStat.textContent = `ATK / ${card.atk}`;
        statsEl.appendChild(atkStat);
      }
      if (card.def !== undefined) {
        const defStat = document.createElement('div');
        defStat.className = 'stat-item';
        defStat.textContent = `DEF / ${card.def}`;
        statsEl.appendChild(defStat);
      }
    }
  }

  // Description
  const descEl = modalEl.querySelector('#inspect-card-desc');
  if (descEl) descEl.textContent = card.desc || '';

  // Determine initial rarity preset ID
  const setRarity = Array.isArray(card.card_sets) && card.card_sets[0] ? card.card_sets[0].set_rarity : '';
  const rarityName = card.rarity || card.rarity_name || setRarity || 'Common';
  let initialRarityValue = getRarityShaderType(rarityName);

  if (raritySelectEl) {
    raritySelectEl.value = String(initialRarityValue);
  }

  // Load into 3D scene
  if (sceneManager) {
    sceneManager.loadCard(card);
    sceneManager.setRarityOverride(initialRarityValue);
    if (typeof sceneManager.onResize === 'function') {
      // Defer slightly or call immediately to sync viewport with visible modal canvas
      setTimeout(() => sceneManager.onResize(), 10);
    }
  }
}

/**
 * Closes the 3D card inspector modal.
 * 
 * @param {HTMLElement} modalEl 
 */
export function closeInspectorModal(modalEl) {
  if (modalEl) {
    modalEl.classList.add('hidden');
  }
}

/**
 * Sets up modal event listeners for close actions, rarity override change, and favorite button toggle.
 * 
 * @param {Object} options
 * @param {HTMLElement} options.modalEl
 * @param {HTMLElement} [options.closeBtnEl]
 * @param {HTMLElement} [options.backdropEl]
 * @param {HTMLElement} [options.raritySelectEl]
 * @param {HTMLElement} [options.favBtnEl]
 * @param {Object} [options.favoritesManager]
 * @param {Function} [options.getSceneManager] - Returns active CardSceneManager instance
 * @param {Function} [options.onFavoriteToggle] - Callback function when modal favorite is toggled
 */
export function setupInspectorListeners({ modalEl, closeBtnEl, backdropEl, raritySelectEl, favBtnEl, favoritesManager, getSceneManager, onFavoriteToggle }) {
  const handleClose = () => closeInspectorModal(modalEl);

  if (closeBtnEl) {
    closeBtnEl.addEventListener('click', handleClose);
  }

  if (backdropEl) {
    backdropEl.addEventListener('click', handleClose);
  }

  const favBtn = favBtnEl || (modalEl ? modalEl.querySelector('#btn-favorite') : null);
  if (favBtn) {
    favBtn.addEventListener('click', () => {
      const currentCard = modalEl ? modalEl._currentCard : null;
      if (currentCard && favoritesManager) {
        const newState = favoritesManager.toggleFavorite(currentCard.id);
        favBtn.textContent = newState ? '★ Favorited' : '☆ Add to Favorites';
        favBtn.classList.toggle('active', Boolean(newState));
        if (typeof onFavoriteToggle === 'function') {
          onFavoriteToggle(currentCard, newState);
        }
      }
    });
  }

  if (raritySelectEl) {
    raritySelectEl.addEventListener('change', (e) => {
      const sceneManager = getSceneManager ? getSceneManager() : null;
      if (sceneManager && typeof sceneManager.setRarityOverride === 'function') {
        const val = e.target.value;
        // Pass as integer if it's a numeric preset ID, else pass string for auto-mapping
        const rarityArg = /^\d+$/.test(val) ? parseInt(val, 10) : val;
        sceneManager.setRarityOverride(rarityArg);
      }
      soundManager.playFoilShimmer();
    });
  }

  const envSelectEl = modalEl ? modalEl.querySelector('#env-selector') : null;
  if (envSelectEl) {
    envSelectEl.addEventListener('change', (e) => {
      const sceneManager = getSceneManager ? getSceneManager() : null;
      if (sceneManager && typeof sceneManager.setEnvironmentMode === 'function') {
        sceneManager.setEnvironmentMode(e.target.value);
      }
      soundManager.playUIClick();
    });
  }

  const qualitySelectEl = modalEl ? modalEl.querySelector('#quality-selector') : null;
  if (qualitySelectEl) {
    qualitySelectEl.addEventListener('change', (e) => {
      const sceneManager = getSceneManager ? getSceneManager() : null;
      if (sceneManager && typeof sceneManager.setQualityLevel === 'function') {
        sceneManager.setQualityLevel(parseInt(e.target.value, 10));
      }
    });
  }

  const debugSelectEl = modalEl ? modalEl.querySelector('#debug-selector') : null;
  if (debugSelectEl) {
    debugSelectEl.addEventListener('change', (e) => {
      const sceneManager = getSceneManager ? getSceneManager() : null;
      if (sceneManager && typeof sceneManager.setDebugMode === 'function') {
        sceneManager.setDebugMode(parseInt(e.target.value, 10));
      }
    });
  }

  // Foil Customizer Sliders (Item 5)
  const sliders = [
    { id: '#slider-intensity', key: 'intensity', valId: '#val-intensity' },
    { id: '#slider-phase', key: 'phase', valId: '#val-phase' },
    { id: '#slider-glitter', key: 'glitter', valId: '#val-glitter' },
    { id: '#slider-metallic', key: 'metallic', valId: '#val-metallic' }
  ];

  sliders.forEach(({ id, key, valId }) => {
    const input = modalEl ? modalEl.querySelector(id) : null;
    const label = modalEl ? modalEl.querySelector(valId) : null;
    if (input) {
      input.addEventListener('input', (e) => {
        const val = e.target.value;
        if (label) label.textContent = val;
        const sceneManager = getSceneManager ? getSceneManager() : null;
        if (sceneManager && typeof sceneManager.setCustomShaderUniforms === 'function') {
          sceneManager.setCustomShaderUniforms({ [key]: val });
        }
      });
    }
  });

  const canvasBox = modalEl ? modalEl.querySelector('#canvas-container') : null;
  if (canvasBox) {
    canvasBox.addEventListener('dblclick', () => {
      if (!document.fullscreenElement) {
        if (canvasBox.requestFullscreen) {
          canvasBox.requestFullscreen();
        } else if (canvasBox.webkitRequestFullscreen) {
          canvasBox.webkitRequestFullscreen();
        }
      } else {
        if (document.exitFullscreen) {
          document.exitFullscreen();
        }
      }
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalEl && !modalEl.classList.contains('hidden')) {
      if (document.fullscreenElement) {
        if (document.exitFullscreen) document.exitFullscreen();
      } else {
        handleClose();
      }
    }
  });
}

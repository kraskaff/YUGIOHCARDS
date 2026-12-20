import { soundManager } from '../audio/soundManager.js';

/**
 * Categorizes a sorted array of cards into S, A, B, C, D tiers.
 * @param {Array} sortedCards - Array of cards ordered from best (1st) to worst
 * @returns {{ S: Array, A: Array, B: Array, C: Array, D: Array }}
 */
export function categorizeRanks(sortedCards = []) {
  const n = sortedCards.length;
  if (n === 0) return { S: [], A: [], B: [], C: [], D: [] };

  const sCount = Math.max(1, Math.round(n * 0.15));
  const aCount = Math.max(1, Math.round(n * 0.20));
  const bCount = Math.max(1, Math.round(n * 0.30));
  const cCount = Math.max(1, Math.round(n * 0.20));

  const S = sortedCards.slice(0, sCount);
  const A = sortedCards.slice(sCount, sCount + aCount);
  const B = sortedCards.slice(sCount + aCount, sCount + aCount + bCount);
  const C = sortedCards.slice(sCount + aCount + bCount, sCount + aCount + bCount + cCount);
  const D = sortedCards.slice(sCount + aCount + bCount + cCount);

  return { S, A, B, C, D };
}

/**
 * Asynchronous Pairwise MergeSort algorithm for head-to-head comparison
 * @param {Array} items 
 * @param {Function} compareAsync - async (itemA, itemB) => returns 1 if itemA is better, -1 if itemB is better
 * @param {Function} [onProgress] - optional callback (completedMatches, estimatedTotal)
 * @returns {Promise<Array>} Sorted items from best to worst
 */
export async function pairwiseSort(items = [], compareAsync, onProgress) {
  if (items.length <= 1) return [...items];

  let completedMatches = 0;
  const estimatedTotal = Math.max(1, Math.round(items.length * Math.log2(items.length)));

  async function mergeSort(arr) {
    if (arr.length <= 1) return arr;
    const mid = Math.floor(arr.length / 2);
    const left = await mergeSort(arr.slice(0, mid));
    const right = await mergeSort(arr.slice(mid));
    return await merge(left, right);
  }

  async function merge(left, right) {
    const result = [];
    let i = 0;
    let j = 0;

    while (i < left.length && j < right.length) {
      completedMatches++;
      if (typeof onProgress === 'function') {
        onProgress(completedMatches, estimatedTotal);
      }

      // Ask user to pick between left[i] and right[j]
      const choice = await compareAsync(left[i], right[j]);
      if (choice >= 0) {
        result.push(left[i]);
        i++;
      } else {
        result.push(right[j]);
        j++;
      }
    }

    return result.concat(left.slice(i)).concat(right.slice(j));
  }

  return await mergeSort(items);
}

export class TierListTournament {
  /**
   * @param {Object} options
   * @param {HTMLElement} options.modalEl
   * @param {Function} options.getFavoriteCards
   * @param {Function} [options.onInspectCard]
   */
  constructor({ modalEl, getFavoriteCards, onInspectCard }) {
    this.modalEl = modalEl;
    this.getFavoriteCards = getFavoriteCards;
    this.onInspectCard = onInspectCard;
    this.activeMatchResolve = null;

    this._boundKeyDown = this.handleKeyDown.bind(this);
  }

  start() {
    if (!this.modalEl) return;
    const favorites = typeof this.getFavoriteCards === 'function' ? this.getFavoriteCards() : [];
    if (favorites.length < 4) {
      alert(`Please add at least 4 cards to favorites first! (Current: ${favorites.length}/20)`);
      return;
    }

    this.modalEl.classList.remove('hidden');
    soundManager.playCardFlip();

    window.addEventListener('keydown', this._boundKeyDown);
    this.runTournament(favorites);
  }

  close() {
    if (this.modalEl) {
      this.modalEl.classList.add('hidden');
    }
    window.removeEventListener('keydown', this._boundKeyDown);
    if (this.activeMatchResolve) {
      this.activeMatchResolve(0);
      this.activeMatchResolve = null;
    }
  }

  handleKeyDown(e) {
    if (!this.activeMatchResolve) return;
    if (e.key === '1' || e.key === 'ArrowLeft') {
      this.resolveMatch(1); // Pick Left
    } else if (e.key === '2' || e.key === 'ArrowRight') {
      this.resolveMatch(-1); // Pick Right
    } else if (e.key === 'Escape') {
      this.close();
    }
  }

  resolveMatch(choice) {
    if (this.activeMatchResolve) {
      soundManager.playUIClick();
      const resolve = this.activeMatchResolve;
      this.activeMatchResolve = null;
      resolve(choice);
    }
  }

  async runTournament(favoriteCards) {
    this.renderBattleScreen();

    const compareAsync = (cardA, cardB) => {
      return new Promise((resolve) => {
        this.activeMatchResolve = resolve;
        this.renderPairMatch(cardA, cardB);
      });
    };

    const onProgress = (current, total) => {
      const progressEl = this.modalEl.querySelector('#battle-progress-bar');
      const textEl = this.modalEl.querySelector('#battle-progress-text');
      const pct = Math.min(100, Math.round((current / total) * 100));
      if (progressEl) progressEl.style.width = `${pct}%`;
      if (textEl) textEl.textContent = `Match ${current} (Approx. ${pct}%)`;
    };

    const sortedCards = await pairwiseSort(favoriteCards, compareAsync, onProgress);
    soundManager.playFoilShimmer();
    this.renderTierListResults(sortedCards);
  }

  renderBattleScreen() {
    this.modalEl.innerHTML = `
      <div class="modal-backdrop" id="tier-modal-backdrop"></div>
      <div class="modal-content tier-modal-box">
        <button class="close-btn" id="tier-close-btn">&times;</button>
        <div class="tier-battle-header">
          <h2>⚔️ Tier List Head-to-Head Battle</h2>
          <p class="subtitle">Click the better card or use hotkeys: <strong>[1 / &larr; Left]</strong> vs <strong>[2 / &rarr; Right]</strong></p>
          <div class="progress-container">
            <div class="progress-bar-fill" id="battle-progress-bar" style="width: 0%"></div>
          </div>
          <span class="progress-text" id="battle-progress-text">Preparing matches...</span>
        </div>
        <div class="versus-container" id="versus-container">
          <!-- Pair match will render here -->
        </div>
      </div>
    `;

    const closeBtn = this.modalEl.querySelector('#tier-close-btn');
    const backdrop = this.modalEl.querySelector('#tier-modal-backdrop');
    if (closeBtn) closeBtn.onclick = () => this.close();
    if (backdrop) backdrop.onclick = () => this.close();
  }

  renderPairMatch(cardA, cardB) {
    const versusEl = this.modalEl.querySelector('#versus-container');
    if (!versusEl) return;

    const imgA = cardA.card_images?.[0]?.image_url || cardA.card_images?.[0]?.image_url_small || '';
    const imgB = cardB.card_images?.[0]?.image_url || cardB.card_images?.[0]?.image_url_small || '';

    versusEl.innerHTML = `
      <div class="card-versus-slot left-slot" id="slot-left">
        <div class="versus-card-wrapper">
          <img src="${imgA}" alt="${cardA.name}" class="versus-img">
          <div class="versus-card-info">
            <h3>${cardA.name}</h3>
            <span class="versus-badge">${cardA.type || 'Card'}</span>
          </div>
        </div>
        <button class="btn-select-card left-btn">Pick Left (Key 1 / &larr;)</button>
      </div>

      <div class="versus-divider">VS</div>

      <div class="card-versus-slot right-slot" id="slot-right">
        <div class="versus-card-wrapper">
          <img src="${imgB}" alt="${cardB.name}" class="versus-img">
          <div class="versus-card-info">
            <h3>${cardB.name}</h3>
            <span class="versus-badge">${cardB.type || 'Card'}</span>
          </div>
        </div>
        <button class="btn-select-card right-btn">Pick Right (Key 2 / &rarr;)</button>
      </div>
    `;

    const leftSlot = versusEl.querySelector('#slot-left');
    const rightSlot = versusEl.querySelector('#slot-right');

    if (leftSlot) leftSlot.onclick = () => this.resolveMatch(1);
    if (rightSlot) rightSlot.onclick = () => this.resolveMatch(-1);
  }

  renderTierListResults(sortedCards) {
    const ranks = categorizeRanks(sortedCards);
    const modalBox = this.modalEl.querySelector('.modal-content');
    if (!modalBox) return;

    modalBox.innerHTML = `
      <button class="close-btn" id="tier-close-btn">&times;</button>
      <div class="tier-results-header">
        <h2>🏆 Your Custom Yu-Gi-Oh! Tier List</h2>
        <p class="subtitle">Based on your pairwise battle selections (${sortedCards.length} Cards Ranked)</p>
      </div>

      <div class="tier-rows-container">
        ${this.renderTierRow('S', 'TOP GOD TIER', ranks.S, '#f5c542')}
        ${this.renderTierRow('A', 'HIGH TIER', ranks.A, '#a855f7')}
        ${this.renderTierRow('B', 'MID TIER', ranks.B, '#38bdf8')}
        ${this.renderTierRow('C', 'LOW TIER', ranks.C, '#10b981')}
        ${this.renderTierRow('D', 'BOTTOM TIER', ranks.D, '#94a3b8')}
      </div>

      <div class="tier-actions">
        <button class="btn-restart-battle" id="btn-restart-battle">🔄 Restart Battle</button>
        <button class="btn-close-results" id="btn-close-results">Done</button>
      </div>
    `;

    const closeBtn = modalBox.querySelector('#tier-close-btn');
    const doneBtn = modalBox.querySelector('#btn-close-results');
    const restartBtn = modalBox.querySelector('#btn-restart-battle');

    if (closeBtn) closeBtn.onclick = () => this.close();
    if (doneBtn) doneBtn.onclick = () => this.close();
    if (restartBtn) restartBtn.onclick = () => this.start();

    // Add click event for cards in Tier List to inspect in 3D
    const cardImgs = modalBox.querySelectorAll('.tier-card-img');
    cardImgs.forEach((img) => {
      img.onclick = () => {
        const cardId = Number(img.dataset.cardId);
        const targetCard = sortedCards.find((c) => c.id === cardId);
        if (targetCard && typeof this.onInspectCard === 'function') {
          this.close();
          this.onInspectCard(targetCard);
        }
      };
    });
  }

  renderTierRow(tierName, label, cards, colorHex) {
    const cardsHtml = cards.length > 0
      ? cards.map((c) => {
          const img = c.card_images?.[0]?.image_url_small || c.card_images?.[0]?.image_url || '';
          return `<div class="tier-card-item">
            <img src="${img}" alt="${c.name}" title="${c.name}" class="tier-card-img" data-card-id="${c.id}">
          </div>`;
        }).join('')
      : `<span class="empty-tier-text">No cards in this tier</span>`;

    return `
      <div class="tier-row" style="--tier-color: ${colorHex}">
        <div class="tier-label-box" style="background: ${colorHex}">
          <span class="tier-letter">${tierName}</span>
          <span class="tier-sublabel">${label}</span>
        </div>
        <div class="tier-cards-list">
          ${cardsHtml}
        </div>
      </div>
    `;
  }
}

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { filterCards, renderCatalog } from '../../src/ui/catalogUI.js';
import { openInspectorModal, closeInspectorModal, setupInspectorListeners } from '../../src/ui/inspectorUI.js';

const yearCards = [
  { id: 11, name: 'Old One', release_date: '2002-03-08' },
  { id: 12, name: 'Mid One', release_date: '2011-05-17' },
  { id: 13, name: 'New One', release_date: '2020-05-08' },
  { id: 14, name: 'Undated One' }
];

describe('catalog year range filter', () => {
  it('returns everything when both bounds are unset', () => {
    expect(filterCards(yearCards, {}).map(c => c.id)).toEqual([11, 12, 13, 14]);
    expect(filterCards(yearCards, { yearFrom: 'all', yearTo: 'all' }).map(c => c.id)).toEqual([11, 12, 13, 14]);
  });

  it('filters to cards released on or after the lower bound', () => {
    expect(filterCards(yearCards, { yearFrom: 2011 }).map(c => c.id)).toEqual([12, 13]);
  });

  it('filters to cards released on or before the upper bound', () => {
    expect(filterCards(yearCards, { yearTo: 2011 }).map(c => c.id)).toEqual([11, 12]);
  });

  it('supports an inclusive range and a single year', () => {
    expect(filterCards(yearCards, { yearFrom: 2011, yearTo: 2020 }).map(c => c.id)).toEqual([12, 13]);
    expect(filterCards(yearCards, { yearFrom: 2011, yearTo: 2011 }).map(c => c.id)).toEqual([12]);
  });

  it('excludes undated cards once a bound is active instead of guessing a year', () => {
    expect(filterCards(yearCards, { yearFrom: 1900 }).map(c => c.id)).toEqual([11, 12, 13]);
  });

  it('accepts string values as they arrive from a select element', () => {
    expect(filterCards(yearCards, { yearFrom: '2011', yearTo: '2020' }).map(c => c.id)).toEqual([12, 13]);
  });

  it('combines with the existing search filter', () => {
    const combined = filterCards(yearCards, { yearFrom: 2011, search: 'new' });
    expect(combined.map(c => c.id)).toEqual([13]);
  });
});

describe('catalog paging', () => {
  const manyCards = Array.from({ length: 25 }, (_, i) => ({ id: i + 1, name: `Card ${i + 1}` }));

  it('renders only the requested window and reports the totals', () => {
    const container = document.createElement('div');
    const result = renderCatalog(container, manyCards, () => {}, null, null, { limit: 10 });

    expect(result).toEqual({ rendered: 10, total: 25 });
    expect(container.querySelectorAll('.card-item')).toHaveLength(10);
  });

  it('offers a load-more control that reports the remainder', () => {
    const container = document.createElement('div');
    const onLoadMore = vi.fn();
    renderCatalog(container, manyCards, () => {}, null, null, { limit: 10, onLoadMore });

    const button = container.querySelector('.catalog-load-more');
    expect(button).not.toBeNull();
    expect(button.textContent).toContain('15');
    button.click();
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('omits the load-more control when everything fits', () => {
    const container = document.createElement('div');
    const result = renderCatalog(container, manyCards, () => {}, null, null, { limit: 100 });

    expect(result).toEqual({ rendered: 25, total: 25 });
    expect(container.querySelector('.catalog-load-more')).toBeNull();
  });

  it('renders everything when no limit is given, preserving the old contract', () => {
    const container = document.createElement('div');
    renderCatalog(container, manyCards, () => {}, null, null);
    expect(container.querySelectorAll('.card-item')).toHaveLength(25);
  });
});

const mockCards = [
  {
    id: 1,
    name: 'Dark Magician',
    type: 'Normal Monster',
    desc: 'The ultimate wizard in terms of attack and defense.',
    atk: 2500,
    def: 2100,
    level: 7,
    race: 'Spellcaster',
    attribute: 'DARK',
    rarity: 'Ultra Rare',
    card_images: [{ image_url_small: 'dark_magician.jpg' }]
  },
  {
    id: 2,
    name: 'Blue-Eyes White Dragon',
    type: 'Normal Monster',
    desc: 'This legendary dragon is a powerful engine of destruction.',
    atk: 3000,
    def: 2500,
    level: 8,
    race: 'Dragon',
    attribute: 'LIGHT',
    rarity: 'Secret Rare',
    card_images: [{ image_url_small: 'blue_eyes.jpg' }]
  },
  {
    id: 3,
    name: 'Monster Reborn',
    type: 'Spell Card',
    desc: 'Target 1 monster in either GY; Special Summon it.',
    race: 'Normal',
    rarity: 'Super Rare',
    card_images: [{ image_url_small: 'monster_reborn.jpg' }]
  },
  {
    id: 4,
    name: 'Mirror Force',
    type: 'Trap Card',
    desc: 'When an opponent monster declares an attack: Destroy all opponent Attack Position monsters.',
    race: 'Normal',
    rarity: 'Secret Rare',
    card_images: [{ image_url_small: 'mirror_force.jpg' }]
  }
];

describe('Catalog UI & Filtering', () => {
  it('should filter cards by search text', () => {
    const results = filterCards(mockCards, { search: 'blue' });
    expect(results).toHaveLength(1);
    expect(results[0].name).toBe('Blue-Eyes White Dragon');
  });

  it('should filter cards by card type', () => {
    const spellCards = filterCards(mockCards, { type: 'spell' });
    expect(spellCards).toHaveLength(1);
    expect(spellCards[0].name).toBe('Monster Reborn');

    const trapCards = filterCards(mockCards, { type: 'trap' });
    expect(trapCards).toHaveLength(1);
    expect(trapCards[0].name).toBe('Mirror Force');

    const monsterCards = filterCards(mockCards, { type: 'monster' });
    expect(monsterCards).toHaveLength(2);
  });

  it('should filter cards by attribute', () => {
    const darkCards = filterCards(mockCards, { attribute: 'DARK' });
    expect(darkCards).toHaveLength(1);
    expect(darkCards[0].name).toBe('Dark Magician');
  });

  it('should filter cards using combined criteria', () => {
    const results = filterCards(mockCards, { search: 'dragon', type: 'monster', attribute: 'LIGHT' });
    expect(results).toHaveLength(1);
    expect(results[0].name).toBe('Blue-Eyes White Dragon');
  });

  it('should render catalog card elements into container', () => {
    const container = document.createElement('div');
    const onCardClick = vi.fn();

    renderCatalog(container, mockCards, onCardClick);

    const items = container.querySelectorAll('.card-item');
    expect(items).toHaveLength(4);
    expect(items[0].querySelector('.card-name').textContent).toBe('Dark Magician');

    items[0].click();
    expect(onCardClick).toHaveBeenCalledWith(mockCards[0]);
  });

  it('should render empty message when no cards match filter', () => {
    const container = document.createElement('div');
    renderCatalog(container, [], vi.fn());

    expect(container.querySelector('.empty-catalog')).not.toBeNull();
    expect(container.textContent).toContain('No cards match');
  });
});

describe('Inspector UI Modal', () => {
  let modalEl, nameEl, descEl, badgesEl, statsEl, raritySelectEl, mockSceneManager;

  beforeEach(() => {
    document.body.innerHTML = `
      <div id="inspector-modal" class="modal hidden">
        <div class="modal-backdrop" id="modal-close"></div>
        <div class="modal-content">
          <button class="close-btn" id="btn-close-modal">&times;</button>
          <div id="canvas-container"></div>
          <h2 id="inspect-card-name"></h2>
          <div class="badges" id="inspect-card-badges"></div>
          <div class="stats-row" id="inspect-card-stats"></div>
          <p class="desc" id="inspect-card-desc"></p>
          <select id="rarity-override">
            <option value="secret">Secret Rare</option>
            <option value="ultra">Ultra Rare</option>
            <option value="super">Super Rare</option>
            <option value="ultimate">Ultimate Rare</option>
            <option value="ghost">Ghost Rare</option>
            <option value="common">Common</option>
          </select>
          <select id="quality-selector">
            <option value="0">Low</option>
            <option value="1">Medium</option>
            <option value="2">High</option>
          </select>
          <select id="debug-selector">
            <option value="0">Final</option>
            <option value="7">Full Surface</option>
          </select>
        </div>
      </div>
    `;

    modalEl = document.getElementById('inspector-modal');
    nameEl = document.getElementById('inspect-card-name');
    descEl = document.getElementById('inspect-card-desc');
    badgesEl = document.getElementById('inspect-card-badges');
    statsEl = document.getElementById('inspect-card-stats');
    raritySelectEl = document.getElementById('rarity-override');

    mockSceneManager = {
      loadCard: vi.fn(),
      setRarityOverride: vi.fn(),
      setQualityLevel: vi.fn(),
      setDebugMode: vi.fn()
    };
  });

  it('should open modal and populate card metadata', () => {
    const card = mockCards[0]; // Dark Magician
    openInspectorModal({
      modalEl,
      card,
      sceneManager: mockSceneManager,
      raritySelectEl
    });

    expect(modalEl.classList.contains('hidden')).toBe(false);
    expect(nameEl.textContent).toBe('Dark Magician');
    expect(descEl.textContent).toBe(card.desc);
    expect(badgesEl.children.length).toBeGreaterThan(0);
    expect(statsEl.textContent).toContain('2500');
    expect(statsEl.textContent).toContain('2100');
    expect(mockSceneManager.loadCard).toHaveBeenCalledWith(card);
    expect(mockSceneManager.setRarityOverride).toHaveBeenCalledWith(3);
  });

  it('should close modal when closeInspectorModal is called', () => {
    modalEl.classList.remove('hidden');
    closeInspectorModal(modalEl);
    expect(modalEl.classList.contains('hidden')).toBe(true);
  });

  it('should close modal on backdrop click, close button click, and escape key', () => {
    const closeBtnEl = document.getElementById('btn-close-modal');
    const backdropEl = document.getElementById('modal-close');

    setupInspectorListeners({
      modalEl,
      closeBtnEl,
      backdropEl,
      raritySelectEl,
      getSceneManager: () => mockSceneManager
    });

    // Test close button
    modalEl.classList.remove('hidden');
    closeBtnEl.click();
    expect(modalEl.classList.contains('hidden')).toBe(true);

    // Test backdrop
    modalEl.classList.remove('hidden');
    backdropEl.click();
    expect(modalEl.classList.contains('hidden')).toBe(true);

    // Test escape key
    modalEl.classList.remove('hidden');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(modalEl.classList.contains('hidden')).toBe(true);
  });

  it('should update rarity override on scene manager when select changes', () => {
    setupInspectorListeners({
      modalEl,
      closeBtnEl: document.getElementById('btn-close-modal'),
      backdropEl: document.getElementById('modal-close'),
      raritySelectEl,
      getSceneManager: () => mockSceneManager
    });

    raritySelectEl.value = 'ghost';
    raritySelectEl.dispatchEvent(new Event('change'));

    expect(mockSceneManager.setRarityOverride).toHaveBeenCalledWith('ghost');
  });

  it('should expose quality and debug mode controls to the scene manager', () => {
    setupInspectorListeners({
      modalEl,
      raritySelectEl,
      getSceneManager: () => mockSceneManager
    });

    const qualitySelect = document.getElementById('quality-selector');
    qualitySelect.value = '1';
    qualitySelect.dispatchEvent(new Event('change'));
    expect(mockSceneManager.setQualityLevel).toHaveBeenCalledWith(1);

    const debugSelect = document.getElementById('debug-selector');
    debugSelect.value = '7';
    debugSelect.dispatchEvent(new Event('change'));
    expect(mockSceneManager.setDebugMode).toHaveBeenCalledWith(7);
  });
});

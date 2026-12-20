import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  parseReleaseDate,
  filterCardsByDate,
  fetchPre2010Cards,
  fetchAllCards,
  getFallbackCards,
  getCardReleaseYear,
  getAvailableYears,
  compactCard
} from '../../src/api/ygoApi.js';

describe('YGO Card API & 2010 Filtering Module', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('parseReleaseDate', () => {
    it('should parse valid YYYY-MM-DD date strings into Date objects', () => {
      const date = parseReleaseDate('2008-09-02');
      expect(date).toBeInstanceOf(Date);
      expect(date.getFullYear()).toBe(2008);
      expect(date.getMonth()).toBe(8); // September (0-indexed)
      expect(date.getDate()).toBe(2);
    });

    it('should return a far future Date for missing or falsy input', () => {
      const date = parseReleaseDate(null);
      expect(date).toBeInstanceOf(Date);
      expect(date.getFullYear()).toBe(9999);
    });
  });

  describe('filterCardsByDate', () => {
    it('should filter cards released on or before 2010-12-31', () => {
      const mockCards = [
        { id: 1, name: 'Blue-Eyes White Dragon', card_sets: [{ set_name: 'LOB' }] }, // 2002
        { id: 2, name: 'Stardust Dragon', card_sets: [{ set_name: 'TDGS' }] }, // 2008
        { id: 3, name: 'Number 39: Utopia', card_sets: [{ set_name: 'YS11' }] } // 2011 (should be excluded)
      ];

      const filtered = filterCardsByDate(mockCards, '2010-12-31', {
        1: '2002-03-08',
        2: '2008-09-02',
        3: '2011-07-10'
      });

      expect(filtered.map(c => c.id)).toEqual([1, 2]);
    });

    it('should use card.misc_info[0].tcg_date if present', () => {
      const mockCards = [
        { id: 101, name: 'Classic Card', misc_info: [{ tcg_date: '2005-05-15' }] },
        { id: 102, name: 'Future Card', misc_info: [{ tcg_date: '2012-01-01' }] }
      ];

      const filtered = filterCardsByDate(mockCards, '2010-12-31');
      expect(filtered.map(c => c.id)).toEqual([101]);
    });

    it('should fallback to 2005-01-01 if date is missing in card object', () => {
      const mockCards = [
        { id: 201, name: 'Undated Card' }
      ];

      const filtered = filterCardsByDate(mockCards, '2010-12-31');
      expect(filtered.length).toBe(1);
      expect(filtered[0].id).toBe(201);
    });
  });

  describe('getFallbackCards', () => {
    it('should return a list of iconic pre-2010 cards', () => {
      const fallback = getFallbackCards();
      expect(Array.isArray(fallback)).toBe(true);
      expect(fallback.length).toBeGreaterThan(0);
      expect(fallback.some(c => c.name === 'Dark Magician')).toBe(true);
      expect(fallback.some(c => c.name === 'Blue-Eyes White Dragon')).toBe(true);
    });

    it('spans both eras so the year filter is exercisable offline', () => {
      const years = getAvailableYears(getFallbackCards());
      expect(years.some(y => y <= 2010)).toBe(true);
      expect(years.some(y => y > 2010)).toBe(true);
    });

    it('gives every fallback card a usable release year', () => {
      for (const card of getFallbackCards()) {
        expect(getCardReleaseYear(card)).not.toBeNull();
      }
    });
  });

  describe('release year helpers', () => {
    it('reads the year from release_date or misc_info tcg_date', () => {
      expect(getCardReleaseYear({ release_date: '2016-08-04' })).toBe(2016);
      expect(getCardReleaseYear({ misc_info: [{ tcg_date: '2011-05-17' }] })).toBe(2011);
    });

    it('returns null when the card has no TCG date rather than guessing', () => {
      expect(getCardReleaseYear({})).toBeNull();
      expect(getCardReleaseYear(null)).toBeNull();
      expect(getCardReleaseYear({ release_date: '' })).toBeNull();
      expect(getCardReleaseYear({ release_date: 'not-a-date' })).toBeNull();
    });

    it('lists distinct years ascending and skips undated cards', () => {
      const years = getAvailableYears([
        { release_date: '2015-01-01' },
        { release_date: '2002-03-08' },
        { release_date: '2015-09-09' },
        {}
      ]);
      expect(years).toEqual([2002, 2015]);
    });
  });

  describe('compactCard', () => {
    it('keeps rendered fields, flattens the date and trims set entries', () => {
      const compact = compactCard({
        id: 7,
        name: 'Test',
        type: 'Effect Monster',
        desc: 'text',
        atk: 100,
        def: 200,
        rank: 4,
        race: 'Warrior',
        attribute: 'DARK',
        misc_info: [{ tcg_date: '2013-04-05', views: 999 }],
        card_images: [
          { image_url: 'a.jpg', image_url_small: 'b.jpg', image_url_cropped: 'c.jpg' },
          { image_url: 'd.jpg' }
        ],
        card_sets: [{ set_name: 'ABC', set_rarity: 'Ultra Rare', set_price: '1.00', set_code: 'ABC-EN001' }]
      });

      expect(compact.release_date).toBe('2013-04-05');
      expect(compact.level).toBe(4);
      expect(compact.card_images).toHaveLength(1);
      expect(compact.card_images[0]).toEqual({ image_url: 'a.jpg', image_url_small: 'b.jpg' });
      expect(compact.card_sets[0]).toEqual({ set_name: 'ABC', set_rarity: 'Ultra Rare' });
      expect(compact.misc_info).toBeUndefined();
    });

    it('tolerates cards with no images or sets', () => {
      const compact = compactCard({ id: 1, name: 'Bare' });
      expect(compact.card_images).toEqual([]);
      expect(compact.card_sets).toEqual([]);
    });
  });

  describe('fetchAllCards', () => {
    it('requests the whole catalog with misc data and compacts it', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: [
            { id: 1, name: 'Old', misc_info: [{ tcg_date: '2002-03-08' }], card_images: [{ image_url: 'a.jpg' }] },
            { id: 2, name: 'New', misc_info: [{ tcg_date: '2020-01-01' }], card_images: [{ image_url: 'b.jpg' }] }
          ]
        })
      });

      const cards = await fetchAllCards();
      expect(global.fetch).toHaveBeenCalledWith('https://db.ygoprodeck.com/api/v7/cardinfo.php?misc=yes');
      // No end date: post-2010 cards must survive.
      expect(cards.map(c => c.id)).toEqual([1, 2]);
      expect(getAvailableYears(cards)).toEqual([2002, 2020]);
    });

    it('falls back when the response carries no cards', async () => {
      global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [] }) });
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const cards = await fetchAllCards();
      expect(cards).toEqual(getFallbackCards());
    });

    it('falls back when the request fails', async () => {
      global.fetch = vi.fn().mockRejectedValue(new Error('Network error'));
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const cards = await fetchAllCards();
      expect(cards).toEqual(getFallbackCards());
    });
  });

  describe('fetchPre2010Cards', () => {
    it('should fetch from API and return filtered cards on success', async () => {
      const mockResponse = {
        data: [
          { id: 1, name: 'Dark Magician', misc_info: [{ tcg_date: '2002-03-08' }] },
          { id: 2, name: 'Zexal Card', misc_info: [{ tcg_date: '2013-05-01' }] }
        ]
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockResponse
      });

      const cards = await fetchPre2010Cards();
      expect(global.fetch).toHaveBeenCalledWith(
        'https://db.ygoprodeck.com/api/v7/cardinfo.php?enddate=2010-12-31&misc=yes'
      );
      expect(cards.map(c => c.id)).toEqual([1]);
    });

    it('should return fallback cards if API fetch fails', async () => {
      global.fetch = vi.fn().mockRejectedValue(new Error('Network error'));
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      const cards = await fetchPre2010Cards();
      expect(cards).toEqual(getFallbackCards());
      expect(consoleSpy).toHaveBeenCalled();
    });

    it('should return fallback cards if HTTP response is not ok', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 500
      });
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      const cards = await fetchPre2010Cards();
      expect(cards).toEqual(getFallbackCards());
      expect(consoleSpy).toHaveBeenCalled();
    });
  });
});

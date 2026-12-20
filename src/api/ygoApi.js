const CARD_INFO_ENDPOINT = 'https://db.ygoprodeck.com/api/v7/cardinfo.php';

export function parseReleaseDate(dateStr) {
  if (!dateStr) return new Date('9999-12-31');
  return new Date(dateStr);
}

/**
 * TCG release year of a card, or null when the date is unknown (OCG-only
 * printings and some promos carry no `tcg_date`).
 * @returns {number|null}
 */
export function getCardReleaseYear(card) {
  const raw = card?.release_date || card?.misc_info?.[0]?.tcg_date;
  if (!raw) return null;
  const year = Number(String(raw).slice(0, 4));
  return Number.isFinite(year) && year > 1990 && year < 2100 ? year : null;
}

/**
 * Ascending list of distinct release years present in the catalog.
 * @returns {number[]}
 */
export function getAvailableYears(cards = []) {
  const years = new Set();
  for (const card of cards) {
    const year = getCardReleaseYear(card);
    if (year !== null) years.add(year);
  }
  return [...years].sort((a, b) => a - b);
}

/**
 * Strips the API payload down to the fields the app actually renders.
 *
 * The full catalog with `misc=yes` is tens of megabytes; storing it verbatim
 * overflows every browser storage backend. Set entries keep only name and
 * rarity because rarity is what drives the foil shader.
 */
export function compactCard(card) {
  if (!card) return null;
  const image = card.card_images?.[0] || {};
  return {
    id: card.id,
    name: card.name,
    type: card.type,
    desc: card.desc,
    atk: card.atk,
    def: card.def,
    level: card.level ?? card.rank,
    race: card.race,
    attribute: card.attribute,
    release_date: card.release_date || card.misc_info?.[0]?.tcg_date || '',
    card_images: image.image_url || image.image_url_small
      ? [{ image_url: image.image_url, image_url_small: image.image_url_small }]
      : [],
    card_sets: (card.card_sets || []).map((set) => ({
      set_name: set.set_name,
      set_rarity: set.set_rarity
    }))
  };
}

/**
 * Fetches the complete card catalog (all years) and compacts it for storage.
 * Throws on failure so the caller can choose its own degradation path instead
 * of silently receiving a six-card sample that looks like a real catalog.
 */
export async function fetchFullCatalog() {
  const res = await fetch(`${CARD_INFO_ENDPOINT}?misc=yes`);
  if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  const data = await res.json();
  const cards = (data.data || []).map(compactCard).filter(Boolean);
  if (cards.length === 0) throw new Error('Empty catalog response');
  return cards;
}

/** Forgiving wrapper: returns the bundled sample list when the request fails. */
export async function fetchAllCards() {
  try {
    return await fetchFullCatalog();
  } catch (err) {
    console.warn('Full catalog fetch failed, using fallback catalog', err);
    return getFallbackCards();
  }
}

export function filterCardsByDate(cards, cutoffDateStr = '2010-12-31', customDateMap = {}) {
  const cutoff = new Date(cutoffDateStr);
  return cards.filter(card => {
    const releaseDateStr = customDateMap[card.id] || card.misc_info?.[0]?.tcg_date || '2005-01-01';
    const cardDate = new Date(releaseDateStr);
    return cardDate <= cutoff;
  });
}

export async function fetchPre2010Cards() {
  try {
    const res = await fetch('https://db.ygoprodeck.com/api/v7/cardinfo.php?enddate=2010-12-31&misc=yes');
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    const data = await res.json();
    return filterCardsByDate(data.data || [], '2010-12-31');
  } catch (err) {
    console.warn('API Fetch failed, using fallback catalog', err);
    return getFallbackCards();
  }
}

export function getFallbackCards() {
  return [
    {
      id: 46986414,
      release_date: '2002-03-08',
      name: 'Dark Magician',
      type: 'Normal Monster',
      desc: 'The ultimate wizard in terms of attack and defense.',
      atk: 2500,
      def: 2100,
      level: 7,
      race: 'Spellcaster',
      attribute: 'DARK',
      rarity: 'Ultra Rare',
      card_images: [
        {
          image_url: 'https://images.ygoprodeck.com/images/cards/46986414.jpg',
          image_url_small: 'https://images.ygoprodeck.com/images/cards_small/46986414.jpg'
        }
      ]
    },
    {
      id: 89631139,
      release_date: '2002-03-08',
      name: 'Blue-Eyes White Dragon',
      type: 'Normal Monster',
      desc: 'This legendary dragon is a powerful engine of destruction.',
      atk: 3000,
      def: 2500,
      level: 8,
      race: 'Dragon',
      attribute: 'LIGHT',
      rarity: 'Secret Rare',
      card_images: [
        {
          image_url: 'https://images.ygoprodeck.com/images/cards/89631139.jpg',
          image_url_small: 'https://images.ygoprodeck.com/images/cards_small/89631139.jpg'
        }
      ]
    },
    {
      id: 44508094,
      release_date: '2008-09-02',
      name: 'Stardust Dragon',
      type: 'Synchro Monster',
      desc: '1 Tuner + 1+ non-Tuner monsters\nWhen a card or effect is activated that would destroy a card(s) on the field (Quick Effect): You can Tribute this card; negate the activation, and if you do, destroy it.',
      atk: 2500,
      def: 2000,
      level: 8,
      race: 'Dragon',
      attribute: 'WIND',
      rarity: 'Ghost Rare',
      card_images: [
        {
          image_url: 'https://images.ygoprodeck.com/images/cards/44508094.jpg',
          image_url_small: 'https://images.ygoprodeck.com/images/cards_small/44508094.jpg'
        }
      ]
    },
    {
      id: 74677422,
      release_date: '2002-03-08',
      name: 'Red-Eyes Black Dragon',
      type: 'Normal Monster',
      desc: 'A ferocious dragon with a deadly attack.',
      atk: 2400,
      def: 2000,
      level: 7,
      race: 'Dragon',
      attribute: 'DARK',
      rarity: 'Super Rare',
      card_images: [
        {
          image_url: 'https://images.ygoprodeck.com/images/cards/74677422.jpg',
          image_url_small: 'https://images.ygoprodeck.com/images/cards_small/74677422.jpg'
        }
      ]
    },
    {
      id: 38033121,
      release_date: '2003-07-18',
      name: 'Dark Magician Girl',
      type: 'Effect Monster',
      desc: 'Gains 300 ATK for every "Dark Magician" or "Magician of Black Chaos" in the GY.',
      atk: 2000,
      def: 1700,
      level: 6,
      race: 'Spellcaster',
      attribute: 'DARK',
      rarity: 'Secret Rare',
      card_images: [
        {
          image_url: 'https://images.ygoprodeck.com/images/cards/38033121.jpg',
          image_url_small: 'https://images.ygoprodeck.com/images/cards_small/38033121.jpg'
        }
      ]
    },
    {
      id: 70095154,
      release_date: '2005-10-20',
      name: 'Cyber Dragon',
      type: 'Effect Monster',
      desc: 'If your opponent controls a monster and you control no monsters, you can Special Summon this card (from your hand).',
      atk: 2100,
      def: 1600,
      level: 5,
      race: 'Machine',
      attribute: 'LIGHT',
      rarity: 'Ultimate Rare',
      card_images: [
        {
          image_url: 'https://images.ygoprodeck.com/images/cards/70095154.jpg',
          image_url_small: 'https://images.ygoprodeck.com/images/cards_small/70095154.jpg'
        }
      ]
    },
    // Post-2010 entries keep the offline fallback usable for the year filter.
    {
      id: 84013237,
      release_date: '2011-05-17',
      name: 'Number 39: Utopia',
      type: 'XYZ Monster',
      desc: '2 Level 4 monsters. When a monster declares an attack: You can detach 1 Xyz Material from this card; negate the attack.',
      atk: 2500,
      def: 2000,
      level: 4,
      race: 'Warrior',
      attribute: 'LIGHT',
      rarity: 'Ultra Rare',
      card_images: [
        {
          image_url: 'https://images.ygoprodeck.com/images/cards/84013237.jpg',
          image_url_small: 'https://images.ygoprodeck.com/images/cards_small/84013237.jpg'
        }
      ]
    },
    {
      id: 38517737,
      release_date: '2016-08-04',
      name: 'Blue-Eyes Alternative White Dragon',
      type: 'Effect Monster',
      desc: 'Cannot be Normal Summoned/Set. Must first be Special Summoned (from your hand) by revealing "Blue-Eyes White Dragon" in your hand.',
      atk: 3000,
      def: 2500,
      level: 8,
      race: 'Dragon',
      attribute: 'LIGHT',
      rarity: 'Ultimate Rare',
      card_images: [
        {
          image_url: 'https://images.ygoprodeck.com/images/cards/38517737.jpg',
          image_url_small: 'https://images.ygoprodeck.com/images/cards_small/38517737.jpg'
        }
      ]
    },
    {
      id: 86066372,
      release_date: '2020-05-08',
      name: 'Accesscode Talker',
      type: 'Link Monster',
      desc: '2+ Effect Monsters. You can banish 1 Link Monster from your field or GY; destroy 1 card on the field.',
      atk: 2300,
      race: 'Cyberse',
      attribute: 'DARK',
      rarity: "Collector's Rare",
      card_images: [
        {
          image_url: 'https://images.ygoprodeck.com/images/cards/86066372.jpg',
          image_url_small: 'https://images.ygoprodeck.com/images/cards_small/86066372.jpg'
        }
      ]
    }
  ];
}

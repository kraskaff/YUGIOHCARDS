import { describe, it, expect } from 'vitest';
import { categorizeRanks, pairwiseSort } from '../../src/ui/tierListUI.js';

describe('TierList Tournament Engine', () => {
  it('should categorize sorted cards into S, A, B, C, D tiers accurately', () => {
    const mockCards = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, name: `Card ${i + 1}` }));
    const ranks = categorizeRanks(mockCards);

    expect(ranks.S).toHaveLength(3); // top 15% of 20 = 3
    expect(ranks.A).toHaveLength(4); // 20% of 20 = 4
    expect(ranks.B).toHaveLength(6); // 30% of 20 = 6
    expect(ranks.C).toHaveLength(4); // 20% of 20 = 4
    expect(ranks.D).toHaveLength(3); // remainder = 3
    expect(ranks.S[0].id).toBe(1);
    expect(ranks.D[ranks.D.length - 1].id).toBe(20);
  });

  it('should execute pairwiseSort merge sort algorithm to sort items based on compare async responses', async () => {
    const items = [
      { id: 4, score: 40 },
      { id: 1, score: 100 },
      { id: 3, score: 60 },
      { id: 2, score: 80 }
    ];

    // Mock compare function: higher score is better (return 1)
    const compareAsync = async (a, b) => (a.score > b.score ? 1 : -1);

    const sorted = await pairwiseSort(items, compareAsync);

    expect(sorted[0].id).toBe(1); // 100
    expect(sorted[1].id).toBe(2); // 80
    expect(sorted[2].id).toBe(3); // 60
    expect(sorted[3].id).toBe(4); // 40
  });
});

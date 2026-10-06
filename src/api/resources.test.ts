import { describe, expect, it } from 'vitest';

import { collectionResults } from './response';

describe('collectionResults', () => {
  it('normalizes DRF arrays and paginated results', () => {
    expect(collectionResults([{ id: 1 }])).toEqual([{ id: 1 }]);
    expect(collectionResults({ results: [{ id: 2 }] })).toEqual([{ id: 2 }]);
  });
});

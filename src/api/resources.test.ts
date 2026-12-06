import { beforeEach, describe, expect, it, vi } from 'vitest';

import { collectionResults } from './response';

describe('collectionResults', () => {
  it('normalizes DRF arrays and paginated results', () => {
    expect(collectionResults([{ id: 1 }])).toEqual([{ id: 1 }]);
    expect(collectionResults({ results: [{ id: 2 }] })).toEqual([{ id: 2 }]);
  });
});

vi.mock('./client', () => ({ apiClient: { get: vi.fn() } }));
vi.mock('../config', () => ({ env: { apiPrefix: '/api/v1' } }));

import { apiClient } from './client';
import { listApiRecords } from './resources';

describe('listApiRecords', () => {
  const get = vi.mocked(apiClient.get);
  beforeEach(() => get.mockReset());

  it('merges subsequent pages and sends requests through the configured API client', async () => {
    get.mockResolvedValueOnce({
      results: [{ id: 1 }],
      next: 'https://backend.example/api/v1/project-tasks/?page=2&project=abc',
    }).mockResolvedValueOnce({ results: [{ id: 2 }], next: null });

    await expect(listApiRecords('project-tasks/?project=abc')).resolves.toEqual([{ id: 1 }, { id: 2 }]);
    expect(get.mock.calls).toEqual([
      ['project-tasks/?project=abc'],
      ['project-tasks/?page=2&project=abc'],
    ]);
  });

  it('rejects repeated links and links to a different resource', async () => {
    get.mockResolvedValueOnce({ results: [], next: '/api/v1/channels/' });
    await expect(listApiRecords('channels/')).rejects.toThrow('repeated a page link');

    get.mockResolvedValueOnce({ results: [], next: '/api/v1/users/' });
    await expect(listApiRecords('channels/')).rejects.toThrow('invalid page link');
  });
});

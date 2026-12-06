import { describe, expect, it } from 'vitest';

import { getApiErrorMessage, parseApiResponse } from './response';

describe('API boundary helpers', () => {
  it('parses JSON and leaves non-JSON responses safe', () => {
    expect(parseApiResponse('{"detail":"Denied"}')).toEqual({ detail: 'Denied' });
    expect(parseApiResponse('upstream unavailable')).toBe('upstream unavailable');
    expect(parseApiResponse('')).toBeNull();
  });

  it('shows validation errors beside the user-facing field names', () => {
    expect(getApiErrorMessage(400, { due_date: ['Use YYYY-MM-DD.'], non_field_errors: ['Check the task.'] }))
      .toBe('due date: Use YYYY-MM-DD.\nCheck the task.');
  });

  it('maps backend error statuses to user-safe messages', () => {
    expect(getApiErrorMessage(401, { error: 'Invalid token' })).toBe('Invalid token');
    expect(getApiErrorMessage(403, null)).toContain('permission');
    expect(getApiErrorMessage(404, null)).toContain('not found');
    expect(getApiErrorMessage(503, null)).toContain('temporarily unavailable');
  });
});

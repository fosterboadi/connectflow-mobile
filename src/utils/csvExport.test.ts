import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-file-system', () => ({}));
vi.mock('expo-sharing', () => ({}));
vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));

import { toCsv } from './csvExport';

describe('response CSV', () => {
  it('quotes delimiters and neutralizes spreadsheet formulas in answers', () => {
    expect(toCsv([['A,B', 'one "quote"', '  =1+1', '@value'], ['Normal', 'line\nbreak']]))
      .toBe('"A,B","one ""quote""","\'  =1+1","\'@value"\r\n"Normal","line\nbreak"');
  });
});

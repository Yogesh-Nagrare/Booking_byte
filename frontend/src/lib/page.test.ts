import { describe, expect, it } from 'vitest';
import { parsePage } from './page';

describe('parsePage', () => {
  it.each([
    ['3', 3],
    ['1', 1],
    [null, 1],
    ['0', 1],
    ['-2', 1],
    ['1.5', 1],
    ['abc', 1],
  ])('parses %j as page %i', (raw, expected) => {
    expect(parsePage(raw)).toBe(expected);
  });
});
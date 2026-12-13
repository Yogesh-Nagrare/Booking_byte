import { describe, expect, it } from 'vitest';
import { detailsSchema } from '../src/modules/details/details.schema';

describe('detailsSchema', () => {
  it('accepts days and turns blank image links into null', () => {
    const parsed = detailsSchema.parse({ description: ' Fun ', imageUrl: '', days: [{ title: 'Day one', note: '', imageUrl: '' }] });
    expect(parsed).toEqual({ description: 'Fun', imageUrl: null, days: [{ title: 'Day one', note: '', imageUrl: null }] });
  });

  it('rejects image links that are not https', () => {
    expect(() => detailsSchema.parse({ description: '', imageUrl: 'javascript:alert(1)', days: [] })).toThrow();
  });

  it('rejects a day without a title', () => {
    expect(() => detailsSchema.parse({ description: '', imageUrl: '', days: [{ title: ' ', note: '', imageUrl: '' }] })).toThrow();
  });
});

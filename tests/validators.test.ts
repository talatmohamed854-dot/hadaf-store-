import { describe, expect, it } from 'vitest';
import { IMAGE_URL_RE, isValidTxId } from '@/lib/validators';

describe('isValidTxId', () => {
  it('accepts a 64-char hex hash', () => expect(isValidTxId('a'.repeat(64))).toBe(true));
  it('rejects wrong length or non-hex', () => { expect(isValidTxId('a'.repeat(63))).toBe(false); expect(isValidTxId('z'.repeat(64))).toBe(false); expect(isValidTxId('')).toBe(false); });
});
describe('IMAGE_URL_RE', () => {
  it('accepts https and uploaded media paths', () => { expect(IMAGE_URL_RE.test('https://example.com/a.png')).toBe(true); expect(IMAGE_URL_RE.test('/api/media/cabc123def456ghi789jkl012m')).toBe(true); });
  it('rejects javascript:, http and traversal', () => { expect(IMAGE_URL_RE.test('javascript:alert(1)')).toBe(false); expect(IMAGE_URL_RE.test('http://x.com/a.png')).toBe(false); expect(IMAGE_URL_RE.test('/api/media/../x')).toBe(false); });
});

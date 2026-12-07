import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { sameOrigin } from '@/lib/csrf';

const req = (headers: Record<string, string>) => new NextRequest('http://shop.test/api/x', { method: 'POST', headers });
describe('sameOrigin', () => {
  it('allows matching origin', () => expect(sameOrigin(req({ origin: 'http://shop.test', host: 'shop.test' }))).toBe(true));
  it('blocks a different origin', () => expect(sameOrigin(req({ origin: 'http://evil.test', host: 'shop.test' }))).toBe(false));
  it('blocks cross-site fetches without origin', () => expect(sameOrigin(req({ 'sec-fetch-site': 'cross-site', host: 'shop.test' }))).toBe(false));
});

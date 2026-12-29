import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  db: { storedFile: { findFirst: vi.fn() } },
}));

vi.mock('@/lib/db', () => ({ db: mocks.db }));
import { GET } from '@/app/api/media/[name]/route';

describe('public media route', () => {
  beforeEach(() => vi.clearAllMocks());

  it('queries image records only and refuses private product files', async () => {
    mocks.db.storedFile.findFirst.mockResolvedValue(null);
    const response = await GET(new Request('https://store.test/api/media/abcdefghij'), {
      params: Promise.resolve({ name: 'abcdefghij' }),
    });
    expect(response.status).toBe(404);
    expect(mocks.db.storedFile.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'abcdefghij', kind: 'image' },
    }));
  });

  it('serves an image record with nosniff protection', async () => {
    mocks.db.storedFile.findFirst.mockResolvedValue({ mime: 'image/png', data: Buffer.from('image-bytes') });
    const response = await GET(new Request('https://store.test/api/media/abcdefghij'), {
      params: Promise.resolve({ name: 'abcdefghij' }),
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(Buffer.from(await response.arrayBuffer()).toString()).toBe('image-bytes');
  });
});

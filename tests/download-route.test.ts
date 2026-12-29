import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  db: {
    downloadToken: { findUnique: vi.fn(), updateMany: vi.fn() },
    storedFile: { findFirst: vi.fn() },
  },
}));

vi.mock('@/lib/db', () => ({ db: mocks.db }));
import { GET } from '@/app/api/download/[token]/route';

const token = 'a'.repeat(43);
const tokenHash = createHash('sha256').update(token).digest('hex');

function request() {
  return new NextRequest('https://store.test/api/download/' + token);
}
function record(overrides: Record<string, unknown> = {}) {
  return {
    id: 'token-record',
    tokenHash,
    downloads: 0,
    maxDownloads: 3,
    expiresAt: new Date(Date.now() + 60_000),
    order: { status: 'PAID' },
    product: { fileKey: 'db:file-1' },
    ...overrides,
  };
}

describe('private product download route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.db.downloadToken.findUnique.mockResolvedValue(record());
    mocks.db.storedFile.findFirst.mockResolvedValue({ name: 'HADAF Free.xlsx', data: Buffer.from('private workbook bytes') });
    mocks.db.downloadToken.updateMany.mockResolvedValue({ count: 1 });
  });

  it('serves a valid private file and increments the counter atomically', async () => {
    const response = await GET(request(), { params: Promise.resolve({ token }) });
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('content-disposition')).toContain('HADAF Free.xlsx');
    expect(Buffer.from(await response.arrayBuffer()).toString()).toBe('private workbook bytes');
    expect(mocks.db.storedFile.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'file-1', kind: 'file' },
    }));
    expect(mocks.db.downloadToken.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ id: 'token-record', downloads: { lt: 3 } }),
      data: { downloads: { increment: 1 } },
    }));
  });

  it('rejects malformed tokens before querying the database', async () => {
    const response = await GET(request(), { params: Promise.resolve({ token: 'bad-token' }) });
    expect(response.status).toBe(404);
    expect(mocks.db.downloadToken.findUnique).not.toHaveBeenCalled();
  });

  it('rejects expired tokens and tokens for unpaid orders', async () => {
    mocks.db.downloadToken.findUnique.mockResolvedValueOnce(record({ expiresAt: new Date(Date.now() - 1000) }));
    const expired = await GET(request(), { params: Promise.resolve({ token }) });
    expect(expired.status).toBe(410);

    mocks.db.downloadToken.findUnique.mockResolvedValueOnce(record({ order: { status: 'PENDING' } }));
    const unpaid = await GET(request(), { params: Promise.resolve({ token }) });
    expect(unpaid.status).toBe(410);
    expect(mocks.db.downloadToken.updateMany).not.toHaveBeenCalled();
  });

  it('rejects exhausted tokens and races that lose the atomic counter update', async () => {
    mocks.db.downloadToken.findUnique.mockResolvedValueOnce(record({ downloads: 3 }));
    const exhausted = await GET(request(), { params: Promise.resolve({ token }) });
    expect(exhausted.status).toBe(410);

    mocks.db.downloadToken.findUnique.mockResolvedValueOnce(record());
    mocks.db.downloadToken.updateMany.mockResolvedValueOnce({ count: 0 });
    const raced = await GET(request(), { params: Promise.resolve({ token }) });
    expect(raced.status).toBe(410);
  });

  it('does not increment a token when the private file is missing', async () => {
    mocks.db.storedFile.findFirst.mockResolvedValue(null);
    const response = await GET(request(), { params: Promise.resolve({ token }) });
    expect(response.status).toBe(404);
    expect(mocks.db.downloadToken.updateMany).not.toHaveBeenCalled();
  });
});

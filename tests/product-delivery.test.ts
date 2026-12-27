import { describe, expect, it } from 'vitest';
import { databaseDeliveryFileIds } from '@/lib/product-delivery';

describe('databaseDeliveryFileIds', () => {
  it('returns unique IDs for database-backed delivery keys', () => {
    expect(databaseDeliveryFileIds(['db:abc123', 'db:abc123', 'private/manual.pdf'])).toEqual(['abc123']);
  });
  it('ignores legacy filesystem keys', () => {
    expect(databaseDeliveryFileIds(['private/manual.pdf', null])).toEqual([]);
  });
  it('rejects an empty database key', () => {
    expect(databaseDeliveryFileIds(['db:'])).toBeNull();
  });
});

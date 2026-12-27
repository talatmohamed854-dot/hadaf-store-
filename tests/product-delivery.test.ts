import { describe, expect, it } from 'vitest';
import { databaseDeliveryFileIds } from '@/lib/product-delivery';

describe('databaseDeliveryFileIds', () => {
  it('returns unique IDs for database-backed delivery keys', () => {
    expect(databaseDeliveryFileIds(['db:abc123', 'db:abc123'])).toEqual(['abc123']);
  });
  it('rejects legacy filesystem keys so checkout fails closed', () => {
    expect(databaseDeliveryFileIds(['private/manual.pdf'])).toBeNull();
  });
  it('rejects missing delivery keys', () => {
    expect(databaseDeliveryFileIds([null])).toBeNull();
  });
  it('rejects an empty database key', () => {
    expect(databaseDeliveryFileIds(['db:'])).toBeNull();
  });
  it('rejects whitespace-padded database IDs', () => {
    expect(databaseDeliveryFileIds(['db: abc123 '])).toBeNull();
  });
});

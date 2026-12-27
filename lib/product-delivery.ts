/** Extract unique database-backed delivery IDs from product file keys.
 * Returns null for malformed db: keys; legacy filesystem keys are ignored.
 */
export function databaseDeliveryFileIds(fileKeys: Array<string | null | undefined>): string[] | null {
  const databaseKeys = fileKeys.filter((key): key is string => typeof key === 'string' && key.startsWith('db:'));
  const ids = databaseKeys.map(key => key.slice(3));
  if (ids.some(id => id.length === 0)) return null;
  return [...new Set(ids)];
}

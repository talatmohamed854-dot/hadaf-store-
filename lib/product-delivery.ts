/** Extract unique database-backed delivery IDs from product file keys.
 * Returns null unless every product has a well-formed database-backed key.
 * Legacy filesystem keys are deliberately rejected for checkout.
 */
export function databaseDeliveryFileIds(fileKeys: Array<string | null | undefined>): string[] | null {
  if (fileKeys.some((key) => typeof key !== 'string' || !key.startsWith('db:'))) return null;
  const ids = fileKeys.map((key) => key!.slice(3));
  if (ids.some((id) => id.length === 0 || id.trim() !== id)) return null;
  return [...new Set(ids)];
}

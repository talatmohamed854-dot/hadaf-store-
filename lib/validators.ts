/** TRON (TRC20) transaction hashes are 64 hexadecimal characters. */
export const TXID_RE = /^(0x)?[0-9a-fA-F]{64}$/;
export const isValidTxId = (v: string) => TXID_RE.test(v);
/** Product images are either https URLs or files uploaded through the admin (served by /api/media). */
export const IMAGE_URL_RE = /^(https:\/\/\S+|\/api\/media\/[a-z0-9]{10,40})$/;

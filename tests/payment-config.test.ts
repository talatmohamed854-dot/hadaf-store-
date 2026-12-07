import { afterEach, describe, expect, it } from 'vitest';
import { getPaymentInstructions } from '@/lib/payment-config';

const saved = { ...process.env };
afterEach(() => { process.env = { ...saved }; });
describe('getPaymentInstructions', () => {
  it('is null without a wallet address', () => { delete process.env.CRYPTO_WALLET_ADDRESS; expect(getPaymentInstructions()).toBeNull(); });
  it('defaults to USDT on TRC20', () => { process.env.CRYPTO_WALLET_ADDRESS = 'TXyz'; delete process.env.CRYPTO_ASSET; delete process.env.CRYPTO_NETWORK; expect(getPaymentInstructions()).toEqual({ asset: 'USDT', network: 'TRC20', address: 'TXyz' }); });
});

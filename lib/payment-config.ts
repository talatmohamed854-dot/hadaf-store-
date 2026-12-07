/** Manual crypto payment instructions (USDT on TRC20 by default). The address comes from the environment, never from code. */
export type PaymentInstructions = { asset: string; network: string; address: string };

export function getPaymentInstructions(): PaymentInstructions | null {
  const address = process.env.CRYPTO_WALLET_ADDRESS?.trim();
  if (!address) return null;
  return {
    asset: process.env.CRYPTO_ASSET?.trim() || 'USDT',
    network: process.env.CRYPTO_NETWORK?.trim() || 'TRC20',
    address,
  };
}

import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendDeliveryEmail, sendOrderCreatedEmail } from '@/lib/email';

const savedEnv = { ...process.env };
afterEach(() => {
  process.env = { ...savedEnv };
  vi.unstubAllGlobals();
});

describe('delivery emails', () => {
  it('uses neutral ready-to-download wording for free and paid delivery', async () => {
    process.env.RESEND_API_KEY = 'test-key';
    process.env.STORE_EMAIL_FROM = 'HADAF <test@example.com>';
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const sent = await sendDeliveryEmail('customer@example.com', 'HDF-TEST', [
      { productName: 'HADAF Free Trial', url: 'https://example.com/api/download/test-token' },
    ]);

    expect(sent).toBe(true);
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const payload = JSON.parse(String(init.body));
    expect(payload.text).toContain('Your HADAF order HDF-TEST is ready');
    expect(payload.text).toContain('طلبك HDF-TEST جاهز');
    expect(payload.text).toContain('https://example.com/api/download/test-token');
    expect(payload.text).not.toMatch(/Payment confirmed|تم تأكيد الدفع/i);
  });

  it('removes trailing slashes from the configured store URL', async () => {
    process.env.RESEND_API_KEY = 'test-key';
    process.env.STORE_EMAIL_FROM = 'HADAF <test@example.com>';
    process.env.NEXT_PUBLIC_STORE_URL = 'https://store.example.com///';
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await sendOrderCreatedEmail('customer@example.com', 'HDF-TEST', '5.00 USDT');

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const payload = JSON.parse(String(init.body));
    expect(payload.text).toContain('https://store.example.com/orders');
    expect(payload.text).not.toContain('store.example.com////orders');
  });
});

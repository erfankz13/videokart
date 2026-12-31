import { describe, expect, it, vi } from 'vitest';
import { createSmsProvider } from '../src/sms-provider.ts';
import { iranianMobile, phoneCandidates } from '../src/phone.ts';

const config = {
  VIDEOKART_SMS_ENABLED: '1',
  VIDEOKART_SMS_USERNAME: 'example-user',
  VIDEOKART_SMS_PASSWORD: 'example-secret',
  VIDEOKART_SMS_SENDER: '2000123',
  VIDEOKART_OTP_SECRET: 'a'.repeat(64),
};

describe('SMS provider', () => {
  it('only enables sending when configured explicitly', () => {
    expect(createSmsProvider({})).toBeUndefined();
    expect(() => createSmsProvider({ VIDEOKART_SMS_ENABLED: '1' })).toThrow();
  });

  it('sends one SMS via HTTPS POST with an accepted tracking identifier', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(new Response('["123456789012345678"]'));
    await createSmsProvider(config, fetch)!.sendCode('09123456789', '123456');
    const [url, options] = fetch.mock.calls[0]!;
    expect(url).toBe('https://payammatni.com/webservice/url/send.php');
    expect(options?.method).toBe('POST');
    expect(options?.redirect).toBe('error');
    const data = options?.body as URLSearchParams;
    expect(data.get('method')).toBe('sendsms');
    expect(data.get('to')).toBe('09123456789');
    expect(data.get('type')).toBe('0');
    expect(data.get('text')).toContain('123456');
    expect(data.get('from')).toBe('2000123');
    expect(data.get('password')).toBe('example-secret');
  });

  it.each([
    '["0"]',
    '["1"]',
    '["4"]',
    '["5"]',
    '["10"]',
    '{"status":"ok"}',
    'not json',
    '["123456789012345678","0"]',
  ])('rejects provider errors and unexpected responses (%s)', async (body) => {
    const request = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(new Response(body));
    await expect(
      createSmsProvider(config, request)!.sendCode('09123456789', '123456'),
    ).rejects.toThrow('SMS provider did not accept the message.');
    expect(request).toHaveBeenCalledTimes(1);
  });
});

it('normalizes Iranian mobile numbers and retains legacy lookup formats', () => {
  expect(iranianMobile('۰۹۱۲۳۴۵۶۷۸۹')).toBe('09123456789');
  expect(iranianMobile('+98 912 345 6789')).toBe('09123456789');
  expect(iranianMobile('00989123456789')).toBe('09123456789');
  expect(iranianMobile('02123456789')).toBeNull();
  expect(phoneCandidates('09123456789')).toContain('+989123456789');
});

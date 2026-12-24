// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Account from '../src/Account';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('loads the signed-in balance and order history after mobile verification', async () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  let signedIn = false;
  const fetch = vi.fn((path: string, options?: RequestInit) => {
    switch (path) {
      case '/api/v1/account':
        return signedIn
          ? Response.json({
              entitlement: {
                allowance: 30,
                used: 2,
                plan: 'basic',
                expires_at: null,
              },
              sandbox: true,
            })
          : Response.json({ code: 'AUTH_REQUIRED' }, { status: 401 });
      case '/api/v1/auth/methods':
        return Response.json({ otp: true, demo: false });
      case '/api/v1/auth/otp/start':
        expect(options?.body).toBe(JSON.stringify({ phone: '09123456789' }));
        return Response.json({
          challengeId: 'example',
          developmentCode: '123456',
        });
      case '/api/v1/auth/otp/verify':
        expect(options?.body).toBe(
          JSON.stringify({ challengeId: 'example', code: '123456' }),
        );
        signedIn = true;
        return Response.json({ status: 'authenticated' });
      case '/api/v1/account/payments':
        return Response.json([
          {
            id: 'order-id',
            plan: 'basic',
            amount: 199000,
            status: 'paid',
            created_at: '2026-12-24T07:01:05.000Z',
            starts_at: null,
            ends_at: null,
          },
        ]);
      case '/api/v1/auth/logout':
        signedIn = false;
        return new Response(null, { status: 204 });
      default:
        throw new Error('Unexpected request to ' + path);
    }
  });
  vi.stubGlobal('fetch', fetch);

  render(<Account />);
  fireEvent.change(await screen.findByLabelText('شماره موبایل'), {
    target: { value: '۰۹۱۲۳۴۵۶۷۸۹' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'دریافت کد ورود' }));
  fireEvent.change(await screen.findByLabelText('کد ورود'), {
    target: { value: '١٢٣٤٥٦' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'تأیید و ورود' }));

  expect(await screen.findByText('۲۸ از ۳۰ ویدیو')).toBeDefined();
  expect(
    await screen.findByRole('cell', { name: '۱۹۹٬۰۰۰ تومان' }),
  ).toBeDefined();
  expect(screen.getByRole('cell', { name: 'موفق' })).toBeDefined();

  fireEvent.click(screen.getByRole('button', { name: 'خروج از حساب' }));
  expect(await screen.findByLabelText('شماره موبایل')).toBeDefined();
  expect(screen.queryByRole('table')).toBeNull();
});

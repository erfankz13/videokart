// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Diagnostics from '../src/Diagnostics';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('development page', () => {
  it('renders the product name and shows that it is checking the connection', () => {
    const fetchHealth = vi.fn(() => new Promise<Response>(() => {}));
    vi.stubGlobal('fetch', fetchHealth);

    render(<Diagnostics />);

    expect(screen.getByRole('heading', { name: 'VideoKart' })).toBeDefined();
    expect(screen.getByRole('status').textContent).toBe(
      'در حال بررسی اتصال به سرور…',
    );
    expect(fetchHealth).toHaveBeenCalledWith(
      '/api/v1/health',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it('confirms a valid health response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ status: 'ok' })),
    );
    render(<Diagnostics />);

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe(
        'ارتباط با سرور برقرار است.',
      );
    });
  });

  it('reports an unavailable API after an HTTP error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(null, { status: 503 })),
    );
    render(<Diagnostics />);

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe(
        'ارتباط با سرور برقرار نشد.',
      );
    });
  });

  it('rejects a successful HTTP response with an invalid contract', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ status: 'unexpected' })),
    );
    render(<Diagnostics />);

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe(
        'ارتباط با سرور برقرار نشد.',
      );
    });
  });
});

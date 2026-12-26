// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Pricing from '../src/Pricing';

afterEach(cleanup);
beforeEach(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});
describe('subscription pricing page', () => {
  it('shows all public plans, prices and allowances', () => {
    render(<Pricing />);
    expect(
      screen.getByRole('heading', { name: /پلن مناسب فروشگاهت/ }),
    ).toBeDefined();
    expect(screen.getByText('۱۹۹٬۰۰۰')).toBeDefined();
    expect(screen.getByText('۴۹۹٬۰۰۰')).toBeDefined();
    expect(screen.getByText('۳۰ ویدیو')).toBeDefined();
    expect(screen.getByText('۱۰۰ ویدیو')).toBeDefined();
  });

  it('sends plan choices to the studio quota and checkout stage', () => {
    render(<Pricing />);
    const links = screen.getAllByRole('link');
    expect(
      links
        .find((link) => link.textContent?.includes('انتخاب Basic'))
        ?.getAttribute('href'),
    ).toBe('/studio?stage=output&plan=basic');
    expect(
      links
        .find((link) => link.textContent?.includes('انتخاب Pro'))
        ?.getAttribute('href'),
    ).toBe('/studio?stage=output&plan=pro');
  });
});

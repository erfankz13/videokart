// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import Pricing from '../src/Pricing';

afterEach(cleanup);

describe('subscription pricing page', () => {
  it('shows all public plans, prices and allowances', () => {
    render(<Pricing />);
    expect(screen.getByRole('heading', { name: /پلن مناسب فروشگاهت/ })).toBeDefined();
    expect(screen.getByText('۱۹۹٬۰۰۰')).toBeDefined();
    expect(screen.getByText('۴۹۹٬۰۰۰')).toBeDefined();
    expect(screen.getByText('۳۰ ویدیو')).toBeDefined();
    expect(screen.getByText('۱۰۰ ویدیو')).toBeDefined();
  });

  it('sends plan choices to the studio quota and checkout stage', () => {
    render(<Pricing />);
    const links = screen.getAllByRole('link');
    expect(links.find((link) => link.textContent?.includes('انتخاب Basic'))?.getAttribute('href')).toBe('/studio?stage=output');
    expect(links.find((link) => link.textContent?.includes('انتخاب Pro'))?.getAttribute('href')).toBe('/studio?stage=output');
  });
});

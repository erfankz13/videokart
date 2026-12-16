// @vitest-environment jsdom
import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TemplateControls } from '../src/studio/TemplateControls';
import { emptyProduct } from '../src/studio/product';

afterEach(cleanup);
describe('template controls', () => {
  it('switches templates, accents and motion using saved product patches', () => {
    const change = vi.fn();
    const product = { ...emptyProduct(), direction: { classic: true } };
    const view = render(<TemplateControls product={product} change={change} />);
    fireEvent.click(screen.getByRole('button', { name: /Industrial/ }));
    expect(change).toHaveBeenLastCalledWith({
      template: 'industrial',
      motionStyle: 'rise',
    });
    view.rerender(
      <TemplateControls
        product={{ ...product, template: 'industrial', motionStyle: 'rise' }}
        change={change}
      />,
    );
    expect(
      screen
        .getByRole('button', { name: /Industrial/ })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'نارنجی' }));
    expect(change).toHaveBeenLastCalledWith({ accent: 'orange' });
    fireEvent.click(screen.getByRole('button', { name: /تغییر سبک حرکت/ }));
    expect(change).toHaveBeenLastCalledWith({ motionStyle: 'settle' });
  });
});

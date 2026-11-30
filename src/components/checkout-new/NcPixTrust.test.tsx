import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { NcPixSavings, NcPixSecurity } from './NcPixTrust';

describe('Pix savings and security presentation', () => {
  it('keeps the configured label and updates the displayed amount from checkout totals', () => {
    const { container, rerender } = render(<NcPixSavings label="Você está economizando" cents={1256} />);
    expect(container.textContent?.replace(/\s/g, ' ')).toBe('Você está economizando R$ 12,56');
    rerender(<NcPixSavings label="Você está economizando" cents={2319} />);
    expect(container.textContent?.replace(/\s/g, ' ')).toBe('Você está economizando R$ 23,19');
    expect(container.textContent).not.toContain('12,56');
  });
  it('does not invent savings when there is no actual discount', () => {
    const { container } = render(<NcPixSavings label="Você está economizando" cents={0} />);
    expect(container.innerHTML).toBe('');
  });
  it('shows the two generic safety messages without third-party logos or certificates', () => {
    const { container } = render(<NcPixSecurity />);
    expect(container.textContent).toContain('Pagamento100% seguro');
    expect(container.textContent).toContain('ConexãoProtegida');
    expect(container.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(2);
    expect(container.textContent).not.toMatch(/Yever|SSL|certificado/i);
  });
});

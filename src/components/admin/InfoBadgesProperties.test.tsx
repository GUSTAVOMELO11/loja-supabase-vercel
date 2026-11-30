import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { InfoBadgesProperties } from './InfoBadgesProperties';
import { InfoBadgesSection } from '@/components/sn/InfoBadgesSection';
import { createHomeSection, type HomeSection } from '@/lib/home-sections';
import { applyInfoBadgesModel } from '@/lib/info-badges';

function Editor() {
  const [section, setSection] = useState(applyInfoBadgesModel(createHomeSection('info-badges', 'seals'), 'grid'));
  return <>
    <aside><InfoBadgesProperties section={section} patch={(patch: Partial<HomeSection>) => setSection(current => ({ ...current, ...patch }))} /></aside>
    <main><InfoBadgesSection section={section} device="mobile" preview /></main>
  </>;
}

describe('editing the reference information seals', () => {
  beforeAll(() => vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} }));
  afterAll(() => vi.unstubAllGlobals());
  it('edits the same visible seal and preserves the order after changing its text and icon', () => {
    render(<Editor />);
    const preview = within(screen.getByRole('main'));
    expect(preview.getAllByText(/Direto da Fábrica|Entrega para Todo o Brasil|Até 10x sem Juros|Até 10% OFF no Pix/)).toHaveLength(4);
    fireEvent.click(screen.getByRole('button', { name: 'Editar Direto da Fábrica' }));
    fireEvent.change(screen.getByLabelText('Título do selo'), { target: { value: 'Pagamento protegido' } });
    fireEvent.change(screen.getByLabelText('Subtítulo do selo'), { target: { value: 'Seus dados protegidos.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cadeado / pagamento protegido' }));
    const card = preview.getByText('Pagamento protegido').closest('[data-info-badge]')!;
    expect(within(card as HTMLElement).getByText('Seus dados protegidos.')).toBeVisible();
    expect(card.querySelector('svg.lucide-lock-keyhole')).not.toBeNull();
    expect(screen.getByRole('main').querySelectorAll('[data-info-badge]')).toHaveLength(4);
    fireEvent.click(screen.getByRole('button', { name: 'Voltar aos selos' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mover Pagamento protegido para baixo' }));
    expect(screen.getByRole('main').querySelector('[data-info-badge]')?.textContent).toContain('Entrega para Todo o Brasil');
    fireEvent.click(screen.getByRole('button', { name: 'Remover Pagamento protegido' }));
    expect(preview.queryByText('Pagamento protegido')).toBeNull();
    expect(screen.getByRole('main').querySelectorAll('[data-info-badge]')).toHaveLength(3);
  });
});

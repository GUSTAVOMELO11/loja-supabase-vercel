import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreFooter } from '@/components/store/StoreFooter';
import { createDefaultFooter, type StoreFooterConfig } from '@/lib/store-footer';
import type { StoreSettings } from '@/lib/product-types';
import { pageBlock, storePageSchema } from '@/lib/store-pages';

function footer() {
  const f = createDefaultFooter({ support_email: 'contato@exemplo.com' });
  f.company.fields.phone = { value: '9484424529', show: true };
  f.company.fields.whatsapp = { value: '9484424529', show: true };
  return f;
}
function show(f: StoreFooterConfig, id = 'another-store') {
  return render(<StoreFooter store={{ id, slug: 'nova-loja', name: 'Loja', support_email: 'contato@exemplo.com', whatsapp: '11999998888', home: { footer: f } } as StoreSettings} />);
}
afterEach(cleanup);

describe('footer contact next to the email', () => {
  it('opens each published institutional page in a closable dialog and returns focus to its link', async () => {
    const f = footer();
    const pages = ['Sobre a Vivellar', 'Código de rastreio', 'Perguntas frequentes'].map((name, i) => storePageSchema.parse({ id: `custom-${i}`, name, title: name, slug: `pagina-${i}`, kind: 'custom', blocks: [{ ...pageBlock('text'), text: `Conteúdo publicado: ${name}` }], style: {} }));
    f.tabs.items = [{ id: 'institutional', title: 'Institucional', enabled: true, open: false, links: pages.map(page => ({ id: page.id, label: page.name, target: 'page', page: page.id, enabled: true, new_tab: false })) }];
    render(<StoreFooter store={{ id: 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8', slug: 'nova-loja', name: 'Vivellar', pages, home: { footer: f } } as StoreSettings} />);
    for (const page of pages) {
      const link = screen.getByRole('link', { name: page.name });
      expect(link).toHaveAttribute('href', `/loja/nova-loja/pagina/${page.slug}`);
      fireEvent.click(link);
      const dialog = await screen.findByRole('dialog', { name: page.title });
      expect(within(dialog).getByText(`Conteúdo publicado: ${page.name}`)).toBeVisible();
      fireEvent.click(within(dialog).getByRole('button', { name: 'Fechar página' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(document.activeElement).toBe(link);
    }
  });
  it('shows saved phone and WhatsApp below the email, including in old configurations', () => {
    const f = footer();
    delete f.contact!.show_phone; delete f.contact!.show_whatsapp;
    const { container } = show(f);
    expect(screen.getByRole('link', { name: 'contato@exemplo.com' })).toHaveAttribute('href', 'mailto:contato@exemplo.com');
    expect(screen.getByRole('link', { name: 'Telefone: 9484424529' })).toHaveAttribute('href', 'tel:9484424529');
    const whatsapp = screen.getByRole('link', { name: 'WhatsApp: 9484424529' });
    expect(whatsapp).toHaveAttribute('href', 'https://wa.me/559484424529');
    expect(whatsapp).toHaveAttribute('rel', 'noopener noreferrer');
    expect(container.querySelector('.reference-footer-contact')?.textContent).toBe('contato@exemplo.comTelefone: 9484424529WhatsApp: 9484424529');
  });
  it('shows a contact block with phone only and no email or address', () => {
    const f = footer();
    f.contact!.show_email = false; f.contact!.show_whatsapp = false;
    show(f);
    expect(screen.getByRole('link', { name: 'Telefone: 9484424529' })).toBeVisible();
    expect(screen.queryByText('contato@exemplo.com')).toBeNull();
    expect(screen.queryByText(/WhatsApp:/)).toBeNull();
  });
  it('respects independent contact switches and company field visibility without a global fallback', () => {
    const f = footer();
    f.contact!.show_phone = false;
    f.company.fields.whatsapp.show = false;
    show(f);
    expect(screen.queryByText(/Telefone:/)).toBeNull();
    expect(screen.queryByText(/WhatsApp:/)).toBeNull();
    expect(screen.getByRole('link', { name: 'contato@exemplo.com' })).toBeVisible();
  });
  it('hides all contact when disabled and does not create a WhatsApp link without DDD', () => {
    const f = footer(); f.contact!.enabled = false;
    const { unmount } = show(f);
    expect(screen.queryByText(/Telefone:/)).toBeNull();
    expect(screen.queryByText(/WhatsApp:/)).toBeNull();
    unmount();
    f.contact!.enabled = true; f.company.fields.whatsapp.value = '99999-8888';
    show(f);
    expect(screen.getByText('WhatsApp: 99999-8888')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'WhatsApp: 99999-8888' })).toBeNull();
  });
});

describe('footer tracking card and original link', () => {
  it('shows the card below contacts without deleting or duplicating the original tracking link', () => {
    const f = footer(), original = structuredClone(f.tabs.items);
    const { container, unmount } = show(f, 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8');
    expect(screen.getByRole('heading', { name: 'Acompanhe seu pedido' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Rastrear meu pedido' })).toHaveAttribute('href', '/rastrear-pedido?loja=nova-loja');
    expect(screen.queryByRole('link', { name: 'Rastrear Pedido' })).toBeNull();
    expect(f.tabs.items).toEqual(original);
    expect(container.querySelector('.reference-footer-contact')!.nextElementSibling).toHaveClass('reference-footer-tracking');
    unmount();
    f.tracking = { mode: 'link' };
    show(f, 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8');
    expect(screen.queryByRole('heading', { name: 'Acompanhe seu pedido' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Rastrear Pedido' })).toHaveAttribute('href', '/rastrear-pedido?loja=nova-loja');
  });
  it('allows the card explicitly in another store and retains unrelated links', () => {
    const f = footer();
    f.tracking = { mode: 'card', title: 'Acompanhe a entrega', button_label: 'Consultar pedido' };
    f.tabs.items[1]!.links.push({ id: 'other', label: 'Outro atendimento', target: 'url', url: '/rastrear-pedido?loja=other', enabled: true, new_tab: false });
    show(f);
    expect(screen.getByRole('link', { name: 'Consultar pedido' })).toHaveAttribute('href', '/rastrear-pedido?loja=nova-loja');
    expect(screen.getByRole('link', { name: 'Outro atendimento' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Rastrear Pedido' })).toBeNull();
  });
  it('does not require visible contacts and keeps the button accessible with an empty label', () => {
    const f = footer();
    f.contact!.enabled = false; f.tracking = { mode: 'card', button_label: ' ' };
    show(f);
    expect(screen.getByRole('link', { name: 'Rastrear meu pedido' })).toBeVisible();
    expect(screen.queryByText('contato@exemplo.com')).toBeNull();
  });
});

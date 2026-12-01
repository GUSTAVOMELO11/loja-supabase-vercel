import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTrackingView, TRACKING_STEPS } from '@/lib/tracking-view';
import { ROOT_STOREFRONT_ID } from '@/lib/storefront-urls';
const mocks = vi.hoisted(() => ({ request: vi.fn(), verify: vi.fn(), store: { value: {} as any }, search: { value: {} as { loja?: string } } }));
vi.mock('@tanstack/react-router', () => ({ createFileRoute: () => (options: any) => ({ ...options, useLoaderData: () => mocks.store.value, useSearch: () => mocks.search.value }), Link: ({ to, children, ...props }: any) => <a href={to} {...props}>{children}</a>, notFound: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/store.functions', () => ({ getStoreSettings: vi.fn() }));
vi.mock('@/lib/tracking.functions', () => ({ requestTrackingCode: mocks.request, verifyTrackingCode: mocks.verify }));
vi.mock('@/components/sn/StoreTypography', () => ({ StoreTypography: () => null }));
vi.mock('@/components/sn/SnHeader', () => ({ SnHeader: () => <header>Cabeçalho gerenciado existente</header> }));
vi.mock('@/components/store/StoreFooter', () => ({ StoreFooter: () => <footer>Rodapé gerenciado existente</footer> }));
vi.mock('@/components/store/StorePageContent', () => ({ pageAppearance: () => ({}) }));
vi.mock('@/components/store/TrackingPageHeader', () => ({ TrackingPageHeader: () => <header>Cabeçalho anterior</header> }));
import { Route } from '../../routes/rastrear-pedido';
const Page = (Route as unknown as { component: () => React.ReactNode }).component;
const result = { ok: true, orders: [{ order_number: 'QA-001', created_at: '2026-01-12T13:00:00Z', total: 159, product_title: 'Produto de teste', steps: TRACKING_STEPS, view: buildTrackingView({ status: 'pago', paid_at: '2026-01-12T13:05:00Z' }, null) }] };
beforeEach(() => {
  vi.clearAllMocks(); mocks.store.value = { id: ROOT_STOREFRONT_ID, name: 'Vivellar', logo_url: '/logo.png', home: {}, checkout: {}, header: {} }; mocks.search.value = { loja: 'nova-loja' }; mocks.request.mockResolvedValue({ ok: true }); mocks.verify.mockResolvedValue(result);
});
const identify = async () => { fireEvent.change(screen.getByRole('textbox', { name: 'CPF ou e-mail utilizado na compra' }), { target: { value: 'cliente@example.test' } }); fireEvent.click(screen.getByRole('button', { name: 'Rastrear' })); await screen.findByLabelText('Código de verificação'); };
describe('redesenho mantém a consulta protegida e restrita à loja', () => {
  it('abre com a simulação fixa identificada, sem consultar nem mostrar pedidos reais automaticamente', () => {
    const { container } = render(<Page />); expect(mocks.request).not.toHaveBeenCalled(); expect(mocks.verify).not.toHaveBeenCalled(); expect(screen.getByText('Pedido #VL58473')).toBeInTheDocument(); expect(screen.getByText('Simulação ilustrativa')).toBeInTheDocument(); expect(screen.queryByText('Pedido #QA-001')).not.toBeInTheDocument(); expect(container.querySelectorAll('[data-tracking-example] .tracking-step')).toHaveLength(5); expect(container.querySelector('.tracking-delivery-art')).toHaveAttribute('aria-hidden','true'); expect(screen.getByRole('img', { name: 'Vivellar' })).toHaveAttribute('src', '/logo.png');
  });
  it('envia os mesmos dados, exige seis dígitos e só mostra pedidos após verificar o código', async () => {
    const { container } = render(<Page />); const example = container.querySelector('[data-tracking-example]')!.innerHTML; await identify(); expect(container.querySelector('[data-tracking-example]')!.innerHTML).toBe(example); expect(mocks.request).toHaveBeenCalledWith({ data: { identifier: 'cliente@example.test', store_slug: 'nova-loja' } }); expect(screen.queryByText('Pedido #QA-001')).not.toBeInTheDocument(); expect(screen.getByRole('button',{name:'Confirmar identidade'})).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Código de verificação'), { target: { value: '12a3456x7' } }); expect(screen.getByLabelText('Código de verificação')).toHaveValue('123456'); fireEvent.click(screen.getByRole('button', { name: 'Confirmar identidade' })); await screen.findByText('Pedido #QA-001'); expect(mocks.verify).toHaveBeenCalledWith({ data: { identifier: 'cliente@example.test', code: '123456', store_slug: 'nova-loja' } });
    expect(container.querySelector('[data-tracking-example]')!.innerHTML).toBe(example); expect(screen.getByText('Resultado da sua consulta')).toBeInTheDocument(); expect(screen.getByText('Pedido #VL58473')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fazer outra consulta' })); expect(screen.getByRole('textbox',{name:'CPF ou e-mail utilizado na compra'})).toHaveValue(''); expect(screen.queryByText('Pedido #QA-001')).not.toBeInTheDocument();
    expect(container.querySelector('[data-tracking-example]')!.innerHTML).toBe(example);
  });
  it('mostra carregamento e bloqueia novo envio enquanto aguarda a resposta', async () => {
    let finish!: (value: unknown) => void; mocks.request.mockReturnValue(new Promise(resolve => { finish = resolve; })); render(<Page />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '11122233344' } }); fireEvent.click(screen.getByRole('button', { name: 'Rastrear' }));
    expect(screen.getByRole('button', { name: 'Consultando...' })).toBeDisabled(); expect(mocks.verify).not.toHaveBeenCalled(); expect(screen.queryByText('Pedido #QA-001')).not.toBeInTheDocument(); finish({ ok: true }); await screen.findByLabelText('Código de verificação'); expect(mocks.request).toHaveBeenCalledWith({ data: { identifier: '11122233344', store_slug: 'nova-loja' } });
  });
  it.each([['invalid_identifier','Informe um CPF ou e-mail válido.'],['rate_limited','Muitas tentativas.'],['email_unavailable','O envio do código de verificação está temporariamente indisponível.']])('preserva erro de consulta %s sem mostrar pedidos', async (reason, message) => {
    mocks.request.mockResolvedValue({ ok: false, reason }); render(<Page />); fireEvent.change(screen.getByRole('textbox'),{target:{value:'11122233344'}}); fireEvent.click(screen.getByRole('button',{name:'Rastrear'})); await waitFor(()=>expect(screen.getByRole('status')).toHaveTextContent(message)); expect(mocks.verify).not.toHaveBeenCalled(); expect(screen.queryByText('Pedido #QA-001')).not.toBeInTheDocument();
  });
  it('preserva código inválido, retorno e resultado vazio', async () => {
    mocks.verify.mockResolvedValueOnce({ ok:false, reason:'invalid' }).mockResolvedValueOnce({ ok:true, orders:[] }); render(<Page />); await identify(); fireEvent.change(screen.getByLabelText('Código de verificação'),{target:{value:'123456'}}); fireEvent.click(screen.getByRole('button',{name:'Confirmar identidade'})); await waitFor(()=>expect(screen.getByRole('status')).toHaveTextContent('Código inválido ou expirado.')); fireEvent.click(screen.getByRole('button',{name:'Confirmar identidade'})); await screen.findByText('Nenhum pedido encontrado');
  });
  it('outras lojas continuam no visual anterior e páginas gerenciadas preservam cabeçalho e rodapé', () => {
    mocks.store.value.id='outra-loja'; const view=render(<Page />); expect(screen.getByText('Cabeçalho anterior')).toBeInTheDocument(); expect(view.container.querySelector('[data-tracking-design]')).toBeNull(); view.unmount();
    mocks.store.value.id=ROOT_STOREFRONT_ID; mocks.store.value.pages=[{id:'tracking',managed:true}]; render(<Page />); expect(screen.getByText('Cabeçalho gerenciado existente')).toBeInTheDocument(); expect(screen.getByText('Rodapé gerenciado existente')).toBeInTheDocument();
  });
});

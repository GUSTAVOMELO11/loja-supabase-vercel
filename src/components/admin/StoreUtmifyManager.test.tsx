import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const mocks = vi.hoisted(() => {
  const fixture = () => ({
    enabled: true, token_configured: true, api_token: 'fixture-primary-api', utm_script_enabled: true,
    utm_script_src: 'https://cdn.utmify.com.br/scripts/utms/latest.js', pixel_enabled: true,
    pixel_id: 'main-pixel', pixel_script_src: 'https://cdn.utmify.com.br/scripts/pixel/pixel.js', primary_product_ids: ['petit'],
    extra_pixels: [{ label: 'Dashboard B', pixel_id: 'extra-pixel', enabled: true, api_token: 'fixture-extra-api', token_configured: true, product_ids: ['llp'] }],
    products: [{ id: 'petit', name: 'Mini Máquina Petit — interno: produto-01' }, { id: 'llp', name: 'Lava Louças LLP 2.0 — interno: produto-02' }, { id: 'camera', name: 'Câmera de Segurança — interno: camera-03' }],
  });
  return { fixture, settings: fixture(), settingsB: { ...fixture(), api_token: 'fixture-store-b', primary_product_ids: ['only-b'], extra_pixels: [], products: [{ id: 'only-b', name: 'Produto da loja B' }] }, history: Array.from({ length: 12 }, (_, i) => ({ id: String(i), destination_label: i % 2 ? 'Dashboard B' : 'Principal', order_number: `#${1042 - i}`, status: i % 2 ? 'waiting_payment' : 'paid', ok: i !== 3, http_status: i === 3 ? 500 : 200, error: i === 3 ? 'Erro simulado' : null, test_mode: false, created_at: '2026-11-24T11:00:00Z' })), settingsError: false,
    load: vi.fn(), save: vi.fn(), test: vi.fn(), logs: vi.fn(), resync: vi.fn(), refetch: vi.fn(), logsRefetch: vi.fn(), copy: vi.fn() };
});
vi.mock('@/lib/utmify.functions', () => ({ getStoreUtmify: mocks.load, saveStoreUtmify: mocks.save, testStoreUtmify: mocks.test, listUtmifyLogs: mocks.logs, resyncStoreUtmify: mocks.resync }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@tanstack/react-query', () => ({ useQuery: (options: { queryKey: string[] }) => options.queryKey[0] === 'admin-utmify' ? { data: options.queryKey[1] === 'store-b' ? mocks.settingsB : mocks.settings, isLoading: false, isError: mocks.settingsError, refetch: mocks.refetch } : { data: mocks.history, isLoading: false, isError: false, refetch: mocks.logsRefetch } }));
import { StoreUtmifyManager } from './StoreUtmifyManager';

beforeEach(() => {
  vi.clearAllMocks(); mocks.settings = mocks.fixture(); mocks.settingsError = false;
  mocks.save.mockResolvedValue({ ok: true }); mocks.test.mockResolvedValue({ ok: true, message: 'Teste simulado' }); mocks.resync.mockResolvedValue({ count: 2 });
  mocks.refetch.mockImplementation(async () => ({ data: mocks.settings, isError: false })); mocks.logsRefetch.mockResolvedValue({ data: mocks.history }); mocks.copy.mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: mocks.copy } });
});
const selectExtra = () => fireEvent.click(screen.getByRole('button', { name: 'Selecionar Dashboard B' }));
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

describe('gerenciador UTMify aprovado', () => {
  it('shows a single global script and visible copyable tokens; switching dashboards performs no mutation', async () => {
    render(<StoreUtmifyManager storeId="store-fixture" />);
    expect(screen.getAllByRole('textbox', { name: 'Script de UTMs global' })).toHaveLength(1);
    expect(screen.getByLabelText('Credencial de API (x-api-token)')).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText('Credencial de API (x-api-token)')).toHaveValue('fixture-primary-api');
    selectExtra();
    expect(screen.getByLabelText('Credencial de API da dashboard (x-api-token)')).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText('Credencial de API da dashboard (x-api-token)')).toHaveValue('fixture-extra-api');
    fireEvent.click(screen.getByRole('button', { name: 'Copiar credencial' }));
    await waitFor(() => expect(mocks.copy).toHaveBeenCalledExactlyOnceWith('fixture-extra-api'));
    expect(mocks.save).not.toHaveBeenCalled(); expect(mocks.test).not.toHaveBeenCalled(); expect(mocks.resync).not.toHaveBeenCalled();
  });

  it('preserves independent tokens, product IDs and script fields when saving from an additional dashboard', async () => {
    render(<StoreUtmifyManager storeId="store-fixture" />);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar produto' }), { target: { value: 'CAMERA-03' } });
    expect(screen.getByText('Cadastro: camera-03')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Câmera de Segurança' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remover Mini Máquina Petit' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Script de UTMs global' }), { target: { value: 'global-script-fixture' } });
    selectExtra();
    expect(screen.getByRole('checkbox', { name: 'Lava Louças LLP 2.0' })).toBeChecked();
    fireEvent.change(screen.getByLabelText('Credencial de API da dashboard (x-api-token)'), { target: { value: 'new-extra-api' } });
    fireEvent.change(screen.getByLabelText('Código do pixel desta dashboard'), { target: { value: 'extra-pixel-script-fixture' } });
    fireEvent.click(screen.getByRole('button', { name: 'Selecionar Dashboard principal' }));
    expect(screen.getByLabelText('Credencial de API (x-api-token)')).toHaveValue('fixture-primary-api');
    selectExtra(); save();
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
    expect(mocks.save.mock.calls[0]?.[0]?.data).toMatchObject({ store_id: 'store-fixture', enabled: true, api_token: 'fixture-primary-api', utm_script_code: 'global-script-fixture', pixel_code: '', primary_product_ids: ['camera'], extra_pixels: [{ pixel_id: 'extra-pixel', api_token: 'new-extra-api', code: 'extra-pixel-script-fixture', product_ids: ['llp'], clear_api_token: false }] });
    expect(mocks.test).not.toHaveBeenCalled(); expect(mocks.resync).not.toHaveBeenCalled();
  });

  it('keeps the legacy empty selection as all products for the principal and additional dashboards', async () => {
    render(<StoreUtmifyManager storeId="store-fixture" />);
    fireEvent.click(screen.getByRole('button', { name: 'Remover Mini Máquina Petit' }));
    selectExtra(); fireEvent.click(screen.getByRole('button', { name: 'Remover Lava Louças LLP 2.0' }));
    expect(within(screen.getByRole('region', { name: 'Produtos desta dashboard' })).getByText('Todos os produtos', { exact: true })).toBeInTheDocument();
    expect(screen.getByText('Sem produtos selecionados, esta dashboard recebe vendas de todos os produtos.')).toBeInTheDocument();
    save(); await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
    expect(mocks.save.mock.calls[0]?.[0]?.data).toMatchObject({ primary_product_ids: [], extra_pixels: [{ product_ids: [], api_token: 'fixture-extra-api', clear_api_token: false }] });
  });

  it('removes only the explicitly chosen credential and can restore its visible saved value before saving', async () => {
    render(<StoreUtmifyManager storeId="store-fixture" />); selectExtra();
    fireEvent.click(screen.getByRole('button', { name: 'Remover credencial' }));
    expect(screen.getByLabelText('Credencial de API da dashboard (x-api-token)')).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Manter credencial' }));
    expect(screen.getByLabelText('Credencial de API da dashboard (x-api-token)')).toHaveValue('fixture-extra-api');
    fireEvent.click(screen.getByRole('button', { name: 'Remover credencial' })); save();
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
    expect(mocks.save.mock.calls[0]?.[0]?.data).toMatchObject({ api_token: 'fixture-primary-api', extra_pixels: [{ pixel_id: 'extra-pixel', api_token: '', clear_api_token: true }] });
  });

  it('tests only the selected saved dashboard, sending its ID rather than a credential, and blocks unsaved-token tests', async () => {
    render(<StoreUtmifyManager storeId="store-fixture" />);
    fireEvent.change(screen.getByLabelText('Código do pixel desta dashboard'), { target: { value: 'unsaved-primary-script' } });
    expect(screen.getByRole('button', { name: 'Testar sem venda real' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Código do pixel desta dashboard'), { target: { value: '' } });
    selectExtra();
    fireEvent.change(screen.getByLabelText('Credencial de API da dashboard (x-api-token)'), { target: { value: 'unsaved-token' } });
    expect(screen.getByRole('button', { name: 'Testar sem venda real' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Credencial de API da dashboard (x-api-token)'), { target: { value: 'fixture-extra-api' } });
    fireEvent.click(screen.getByRole('button', { name: 'Testar sem venda real' }));
    await waitFor(() => expect(mocks.test).toHaveBeenCalledExactlyOnceWith({ data: { store_id: 'store-fixture', pixel_id: 'extra-pixel' } }));
    expect(mocks.save).not.toHaveBeenCalled(); expect(mocks.resync).not.toHaveBeenCalled();
  });

  it('paginates five logs at a time and retains dashboard, order and failed-event details', () => {
    render(<StoreUtmifyManager storeId="store-fixture" />);
    const history = screen.getByRole('list', { name: 'Histórico de envios' });
    expect(within(history).getAllByRole('listitem')).toHaveLength(5);
    expect(within(history).getByText('Falhou')).toBeInTheDocument();
    expect(within(history).getByText('#1039')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver mais (+5)' }));
    expect(within(history).getAllByRole('listitem')).toHaveLength(10);
    fireEvent.click(screen.getByRole('button', { name: 'Ver mais (+5)' }));
    expect(within(history).getAllByRole('listitem')).toHaveLength(12);
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar menos' }));
    expect(within(history).getAllByRole('listitem')).toHaveLength(5);
  });

  it('retains other dashboard drafts after adding and deleting a dashboard; changes persist only on Save', async () => {
    render(<StoreUtmifyManager storeId="store-fixture" />); selectExtra();
    fireEvent.change(screen.getByLabelText('Credencial de API da dashboard (x-api-token)'), { target: { value: 'draft-B' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar dashboard' }));
    fireEvent.change(screen.getByLabelText('Nome da dashboard'), { target: { value: 'Dashboard C' } });
    fireEvent.change(screen.getByLabelText('Credencial de API da dashboard (x-api-token)'), { target: { value: 'draft-C' } });
    fireEvent.change(screen.getByLabelText('Código do pixel desta dashboard'), { target: { value: 'new-pixel-C' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Mini Máquina Petit' }));
    selectExtra(); expect(screen.getByLabelText('Credencial de API da dashboard (x-api-token)')).toHaveValue('draft-B');
    fireEvent.click(screen.getByRole('button', { name: 'Excluir Dashboard B' }));
    fireEvent.click(screen.getByRole('button', { name: 'Selecionar Dashboard C' }));
    expect(screen.getByLabelText('Credencial de API da dashboard (x-api-token)')).toHaveValue('draft-C');
    expect(mocks.save).not.toHaveBeenCalled(); save();
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
    expect(mocks.save.mock.calls[0]?.[0]?.data).toMatchObject({ primary_product_ids: ['petit'], extra_pixels: [{ label: 'Dashboard C', api_token: 'draft-C', code: 'new-pixel-C', product_ids: ['petit'] }] });
    expect(mocks.save.mock.calls[0]?.[0]?.data.extra_pixels).toHaveLength(1);
  });

  it('does not overwrite unsaved edits after background data refresh or send another store’s credentials', async () => {
    const page = render(<StoreUtmifyManager storeId="store-fixture" />);
    fireEvent.change(screen.getByLabelText('Credencial de API (x-api-token)'), { target: { value: 'local-draft' } });
    mocks.settings = { ...mocks.settings, api_token: 'remote-refresh' };
    page.rerender(<StoreUtmifyManager storeId="store-fixture" />);
    expect(screen.getByLabelText('Credencial de API (x-api-token)')).toHaveValue('local-draft');
    page.rerender(<StoreUtmifyManager storeId="store-b" />);
    expect(screen.getByLabelText('Credencial de API (x-api-token)')).toHaveValue('fixture-store-b');
    expect(screen.queryByRole('button', { name: 'Selecionar Dashboard B' })).toBeNull();
    mocks.refetch.mockResolvedValue({ data: mocks.settingsB, isError: false }); save();
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
    expect(mocks.save.mock.calls[0]?.[0]?.data).toMatchObject({ store_id: 'store-b', api_token: 'fixture-store-b', primary_product_ids: ['only-b'], extra_pixels: [] });
  });

  it('resync keeps its explicit store scope and prevents parallel saves while pending', async () => {
    let finish: (value: { count: number }) => void = () => {};
    mocks.resync.mockReturnValue(new Promise(resolve => { finish = resolve; }));
    render(<StoreUtmifyManager storeId="store-fixture" />);
    fireEvent.click(screen.getByRole('button', { name: 'Reenviar pendentes (7 dias)' }));
    expect(mocks.resync).toHaveBeenCalledExactlyOnceWith({ data: { store_id: 'store-fixture' } });
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    expect(screen.getByLabelText('Credencial de API (x-api-token)')).toBeDisabled();
    finish({ count: 2 });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar' })).toBeEnabled());
    expect(mocks.save).not.toHaveBeenCalled(); expect(mocks.test).not.toHaveBeenCalled();
  });

  it('preserves the draft after a save error and exposes retry rather than saving unloaded settings', async () => {
    mocks.save.mockResolvedValue({ ok: false, error: 'Erro simulado' });
    const page = render(<StoreUtmifyManager storeId="store-fixture" />);
    fireEvent.change(screen.getByLabelText('Credencial de API (x-api-token)'), { target: { value: 'draft-after-error' } }); save();
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
    expect(mocks.refetch).not.toHaveBeenCalled(); expect(screen.getByLabelText('Credencial de API (x-api-token)')).toHaveValue('draft-after-error');
    mocks.settingsError = true; page.rerender(<StoreUtmifyManager storeId="store-fixture" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível carregar a integração UTMify.');
    expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull();
  });
});

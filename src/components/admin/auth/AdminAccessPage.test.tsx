import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ session: { kind: 'signed_out' } as any, navigate: vi.fn(), signIn: vi.fn(), reset: vi.fn(), google: vi.fn(), verify: vi.fn(), enroll: vi.fn(), list: vi.fn(), unenroll: vi.fn(), update: vi.fn(), signOut: vi.fn() }));
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => state.navigate }));
vi.mock('@/lib/admin-session', () => ({ readAdminSession: async () => state.session }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { signInWithOAuth: state.google,
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  signInWithPassword: state.signIn, resetPasswordForEmail: state.reset, updateUser: state.update, signOut: state.signOut,
  mfa: { challengeAndVerify: state.verify, enroll: state.enroll, listFactors: state.list, unenroll: state.unenroll },
} } }));
import { AdminAccessPage } from './AdminAccessPage';
function show(resetPassword = false) { return render(<QueryClientProvider client={new QueryClient()}><AdminAccessPage resetPassword={resetPassword} /></QueryClientProvider>); }
const user = { id: 'owner', email: 'owner@example.com' };
beforeEach(() => {
  vi.clearAllMocks();
  state.session = { kind: 'signed_out' };
  state.signOut.mockResolvedValue({ error: null });
  state.signIn.mockImplementation(async () => { state.session = { kind: 'challenge', user, factors: [{ id: 'factor', status: 'verified' }] }; return { error: null }; });
  state.verify.mockResolvedValue({ error: { message: 'invalid code' } });
  state.reset.mockResolvedValue({ error: null });
  state.list.mockResolvedValue({ data: { all: [{ id: 'verified', status: 'verified', friendly_name: 'Painel da loja' }, { id: 'pending', status: 'unverified', friendly_name: 'Painel da loja' }] }, error: null });
  state.unenroll.mockResolvedValue({ error: null });
  state.enroll.mockResolvedValue({ data: { id: 'new', totp: { qr_code: '<svg xmlns="http://www.w3.org/2000/svg"/>', secret: 'TEST-ONLY-SECRET' } }, error: null });
  state.update.mockResolvedValue({ error: null });
});
afterEach(() => { cleanup(); });
describe('administrative login', () => {
  it('has no public signup and requires the authenticator after a valid password', async () => {
    show();
    await screen.findByLabelText('E-mail');
    expect(screen.queryByText(/Criar conta/)).toBeNull();
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'owner@example.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'existing-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await screen.findByLabelText('Código do autenticador');
    expect(state.navigate).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Código do autenticador'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar código' }));
    await screen.findByText(/Código inválido/);
    expect(state.navigate).not.toHaveBeenCalled();
    state.verify.mockImplementation(async () => { state.session = { kind: 'ready', user }; return { error: null }; });
    fireEvent.change(screen.getByLabelText('Código do autenticador'), { target: { value: '654321' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar código' }));
    await waitFor(() => expect(state.navigate).toHaveBeenCalledWith({ to: '/admin', replace: true }));
  });
  it('shows enrollment only to an authorized account and never deletes a verified factor', async () => {
    state.session = { kind: 'enroll', user };
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Configurar autenticador' }));
    await screen.findByAltText(/QR code/);
    expect(state.unenroll).toHaveBeenCalledExactlyOnceWith({ factorId: 'pending' });
    expect(screen.getByRole('button', { name: 'Confirmar código' })).toBeDisabled();
  });
  it('enforces an existing factor before allowing a password recovery', async () => {
    state.session = { kind: 'challenge', user, factors: [{ id: 'factor', status: 'verified' }] };
    show(true);
    await screen.findByLabelText('Código do autenticador');
    expect(screen.queryByLabelText('Nova senha')).toBeNull();
    expect(state.update).not.toHaveBeenCalled();
  });
});

it('uses Supabase Google OAuth with this deployment callback and never grants admin access', async () => {
  state.google.mockResolvedValue({ error: null, data: { url: 'https://provider.example.test' } });
  show();
  fireEvent.click(await screen.findByRole('button', { name: /google/i }));
  await waitFor(() => expect(state.google).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo: `${location.origin}/auth` } }));
  expect(state.navigate).not.toHaveBeenCalled();
});

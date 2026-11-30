import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, LoaderCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { readAdminSession, type AdminSession } from '@/lib/admin-session';
import { ADMIN_PASSWORD_MAX, ADMIN_PASSWORD_MIN, adminPasswordError } from '@/lib/admin-security';
import { AdminAuthLayout } from './AdminAuthLayout';
import { AdminMfaStep } from './AdminMfaStep';

export function AdminAccessPage({ resetPassword = false }: { resetPassword?: boolean }) {
  const navigate = useNavigate(), cache = useQueryClient();
  const [session, setSession] = useState<AdminSession | null>(null);
  const [forgot, setForgot] = useState(false), [busy, setBusy] = useState(false);
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState(''), [notice, setNotice] = useState('');
  const serial = useRef(0), mounted = useRef(true);
  const refresh = useCallback(async () => {
    const request = ++serial.current;
    try {
      const current = await readAdminSession();
      if (!mounted.current || request !== serial.current) return;
      setSession(current);
      if (current.kind === 'ready' && !resetPassword) {
        cache.clear();
        await navigate({ to: '/admin', replace: true });
      }
    } catch (e) {
      if (mounted.current && request === serial.current) { setError(e instanceof Error ? e.message : 'Não foi possível verificar o acesso.'); setSession(null); }
    }
  }, [cache, navigate, resetPassword]);
  useEffect(() => {
    mounted.current = true;
    void refresh();
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const { data } = supabase.auth.onAuthStateChange(event => {
      // Supabase auth callbacks must not await another auth operation.
      const timer = setTimeout(() => {
        timers.delete(timer);
        if (event === 'PASSWORD_RECOVERY' && !resetPassword) { void navigate({ to: '/reset-password', replace: true }); return; }
        if (['SIGNED_IN', 'SIGNED_OUT', 'MFA_CHALLENGE_VERIFIED', 'TOKEN_REFRESHED'].includes(event)) void refresh();
      }, 0);
      timers.add(timer);
    });
    return () => { mounted.current = false; serial.current++; data.subscription.unsubscribe(); timers.forEach(clearTimeout); };
  }, [navigate, refresh, resetPassword]);

  async function signOut() {
    setBusy(true); setError(''); setPassword(''); setConfirmation('');
    try {
      const result = await supabase.auth.signOut({ scope: 'local' });
      if (result.error) throw result.error;
      cache.clear(); setSession({ kind: 'signed_out' });
      if (resetPassword) await navigate({ to: '/auth', replace: true });
    } catch { setError('Não foi possível sair. Tente novamente.'); }
    finally { setBusy(false); }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      if (forgot) {
        const result = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/reset-password` });
        if (result.error) throw result.error;
        setNotice('Se este e-mail estiver cadastrado, você receberá um link para criar uma nova senha.');
      } else {
        const result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        setPassword('');
        if (result.error) {
          setError(result.error.status === 429 ? 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' : 'Não foi possível entrar. Confira seu e-mail e sua senha.');
          return;
        }
        await refresh();
      }
    } catch { setError('Não foi possível concluir agora. Aguarde um pouco e tente novamente.'); }
    finally { setBusy(false); }
  }

  async function googleSignIn() {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const result = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/auth` } });
      if (result.error) throw result.error;
    } catch { setError('Não foi possível entrar com o Google. Tente novamente.'); }
    finally { setBusy(false); }
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    if (busy || session?.kind !== 'ready') return;
    const validation = adminPasswordError(password, confirmation);
    if (validation) { setError(validation); return; }
    setBusy(true); setError('');
    try {
      const result = await supabase.auth.updateUser({ password });
      if (result.error) throw result.error;
      setPassword(''); setConfirmation('');
      const ended = await supabase.auth.signOut({ scope: 'global' });
      if (ended.error) throw ended.error;
      cache.clear();
      await navigate({ to: '/auth', replace: true });
    } catch { setError('Não foi possível concluir. Confira se o link e o código ainda são válidos e tente novamente.'); }
    finally { setBusy(false); }
  }

  const mfa = session?.kind === 'challenge' || session?.kind === 'enroll';
  const title = mfa ? (session.kind === 'enroll' ? 'Proteja seu acesso' : 'Confirme seu acesso') : resetPassword ? 'Crie uma nova senha' : forgot ? 'Recupere seu acesso' : 'Acesse seu painel';
  const description = mfa ? 'A segunda etapa protege o acesso aos dados e às configurações da loja.' : resetPassword ? 'Use uma senha longa e exclusiva para sua conta.' : forgot ? 'Informe o e-mail da sua conta para receber o link de recuperação.' : 'Entre com sua conta para gerenciar suas lojas.';
  return <AdminAuthLayout title={title} description={description}>
    {error && <p className="admin-auth-error" role="alert" style={{ marginBottom: 18 }}>{error}</p>}
    {notice && <p className="admin-auth-notice" role="status" style={{ marginBottom: 18 }}>{notice}</p>}
    {!session ? <div className="admin-auth-stack">{!error ? <p className="admin-auth-notice" role="status">Conferindo seu acesso…</p> : <button className="admin-auth-secondary" onClick={() => { setError(''); void refresh(); }}>Tentar novamente</button>}</div>
      : session.kind === 'denied' ? <div className="admin-auth-stack"><p className="admin-auth-error" role="alert">Esta conta não tem autorização para acessar o painel.</p><button className="admin-auth-secondary" disabled={busy} onClick={() => void signOut()}>Usar outra conta</button></div>
      : mfa ? <AdminMfaStep key={session.user.id} factors={session.kind === 'challenge' ? session.factors : []} onVerified={refresh} onCancel={signOut} />
      : resetPassword ? (session.kind === 'ready' ? <form onSubmit={changePassword}>
        <label htmlFor="admin-new-password">Nova senha<input id="admin-new-password" type="password" required autoComplete="new-password" minLength={ADMIN_PASSWORD_MIN} maxLength={ADMIN_PASSWORD_MAX} value={password} onChange={e => setPassword(e.target.value)} /></label>
        <label htmlFor="admin-confirm-password">Confirme a nova senha<input id="admin-confirm-password" type="password" required autoComplete="new-password" minLength={ADMIN_PASSWORD_MIN} maxLength={ADMIN_PASSWORD_MAX} value={confirmation} onChange={e => setConfirmation(e.target.value)} /></label>
        <button className="admin-auth-primary" disabled={busy}>{busy && <LoaderCircle size={17} className="admin-auth-spin" />}Salvar nova senha</button>
      </form> : <div className="admin-auth-stack"><p className="admin-auth-notice">Abra o link enviado ao seu e-mail para continuar a recuperação.</p><button className="admin-auth-secondary" onClick={() => void navigate({ to: '/auth', replace: true })}>Voltar ao login</button></div>)
      : session.kind === 'ready' ? <p className="admin-auth-notice" role="status">Abrindo seu painel…</p>
      : <form onSubmit={submit}>
        <label htmlFor="admin-email">E-mail<input id="admin-email" type="email" required autoComplete="username" spellCheck={false} autoCapitalize="none" value={email} onChange={e => setEmail(e.target.value)} placeholder="Seu e-mail" /></label>
        {!forgot && <label htmlFor="admin-password">Senha<input id="admin-password" type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Sua senha" /></label>}
        <button type="submit" className="admin-auth-primary" disabled={busy}>{busy ? <LoaderCircle size={17} className="admin-auth-spin" /> : <ArrowRight size={16} />}{forgot ? 'Enviar link de recuperação' : 'Entrar'}</button>
        {!forgot && <><div className="admin-auth-divider">ou continue com</div><button type="button" className="admin-auth-secondary" disabled={busy} onClick={() => void googleSignIn()}><span aria-hidden="true" style={{ fontSize: 17 }}>G</span>Entrar com Google</button></>}
        <button type="button" className="admin-auth-link" disabled={busy} onClick={() => { setForgot(!forgot); setError(''); setNotice(''); setPassword(''); }}>{forgot ? 'Voltar ao login' : 'Esqueci minha senha'}</button>
      </form>}
  </AdminAuthLayout>;
}

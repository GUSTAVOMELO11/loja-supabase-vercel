import { useState } from 'react';
import type { Factor } from '@supabase/supabase-js';
import { KeyRound, LoaderCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { ADMIN_MFA_NAME, cleanAuthenticatorCode } from '@/lib/admin-security';

export function AdminMfaStep({ factors, onVerified, onCancel }: { factors: Factor[]; onVerified: () => Promise<void>; onCancel: () => Promise<void> }) {
  const [factorId, setFactorId] = useState(factors[0]?.id ?? '');
  const [enrollment, setEnrollment] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function enroll() {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const previous = await supabase.auth.mfa.listFactors();
      if (previous.error) throw previous.error;
      // Only pending enrollments owned by this account and this UI are removed.
      // Never remove a verified factor as a way to recover access.
      for (const factor of previous.data.all.filter(f => f.status === 'unverified' && f.friendly_name === ADMIN_MFA_NAME)) {
        const removed = await supabase.auth.mfa.unenroll({ factorId: factor.id });
        if (removed.error) throw removed.error;
      }
      const result = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: ADMIN_MFA_NAME });
      if (result.error) throw result.error;
      const qr = result.data.totp.qr_code;
      setEnrollment({ id: result.data.id, qr: qr.startsWith('data:image/') ? qr : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qr)}`, secret: result.data.totp.secret });
      setFactorId(result.data.id);
    } catch { setError('Não foi possível configurar o autenticador. Tente novamente. Se persistir, confira se o MFA está habilitado no Lovable Cloud.'); }
    finally { setBusy(false); }
  }
  async function verify(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !factorId || !/^\d{6}$/.test(code)) return;
    setBusy(true); setError('');
    try {
      const result = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
      if (result.error) { setError('Código inválido ou expirado. Confira o aplicativo e tente novamente.'); setCode(''); return; }
      setCode(''); setEnrollment(null);
      await onVerified();
    } catch { setError('Não foi possível confirmar o código. Tente novamente.'); }
    finally { setBusy(false); }
  }
  return <div className="admin-auth-stack">
    {error && <p className="admin-auth-error" role="alert">{error}</p>}
    {!factors.length && !enrollment ? <>
      <p className="admin-auth-notice">Abra um aplicativo autenticador, como Google Authenticator ou Microsoft Authenticator, para configurar seu acesso em duas etapas.</p>
      <button type="button" className="admin-auth-primary" disabled={busy} onClick={() => void enroll()}>{busy ? <LoaderCircle size={17} className="admin-auth-spin" /> : <KeyRound size={17} />}Configurar autenticador</button>
    </> : <form onSubmit={verify}>
      {enrollment && <>
        <p className="admin-auth-notice">Escaneie o QR code no aplicativo autenticador. Depois, digite o código de seis números.</p>
        <div className="admin-auth-qr"><img src={enrollment.qr} width={168} height={168} alt="QR code para cadastrar o painel no seu autenticador" /></div>
        <details><summary>Não consigo escanear o QR code</summary><span>Adicione esta chave manualmente no aplicativo. Guarde-a em local seguro.</span><code>{enrollment.secret}</code></details>
      </>}
      {factors.length > 1 && <label>Autenticador<select value={factorId} disabled={busy} onChange={e => setFactorId(e.target.value)}>{factors.map((factor, index) => <option key={factor.id} value={factor.id}>{factor.friendly_name || `Autenticador ${index + 1}`}</option>)}</select></label>}
      <label htmlFor="admin-mfa-code">Código do autenticador<input id="admin-mfa-code" className="admin-auth-code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required value={code} onChange={e => setCode(cleanAuthenticatorCode(e.target.value))} placeholder="000000" autoFocus /></label>
      <button className="admin-auth-primary" type="submit" disabled={busy || code.length !== 6}>{busy && <LoaderCircle size={17} className="admin-auth-spin" />}Confirmar código</button>
      {factors.length > 0 && <details><summary>Perdi o acesso ao autenticador</summary><p>Use o backup do seu aplicativo autenticador ou solicite a recuperação ao responsável pelo projeto no Lovable Cloud. Recuperar a senha não remove a proteção em duas etapas.</p></details>}
    </form>}
    <button type="button" className="admin-auth-link" disabled={busy} onClick={() => void onCancel()}>Sair e usar outra conta</button>
  </div>;
}

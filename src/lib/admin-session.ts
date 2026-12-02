import type { Factor, User } from '@supabase/supabase-js';

export type AdminSession =
  | { kind: 'signed_out' }
  | { kind: 'denied' }
  | { kind: 'enroll'; user: User }
  | { kind: 'challenge'; user: User; factors: Factor[] }
  | { kind: 'ready'; user: User };

/** This is a UI gate; every admin RPC separately enforces aal2 on the server. */
export async function readAdminSession(): Promise<AdminSession> {
  const { supabase } = await import('@/integrations/supabase/client');
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { kind: 'signed_out' };
  const role = await supabase.rpc('has_role', { _user_id: user.id, _role: 'admin' });
  if (role.error) throw new Error('Não foi possível confirmar sua permissão. Tente novamente.');
  if (role.data !== true) return { kind: 'denied' };
  const assurance = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assurance.error) throw new Error('Não foi possível verificar a segurança da sessão.');
  if (assurance.data.currentLevel === 'aal2') return { kind: 'ready', user };
  const factors = await supabase.auth.mfa.listFactors();
  if (factors.error) throw new Error('Não foi possível carregar o autenticador. Tente novamente.');
  const verified = factors.data.totp.filter(factor => factor.status === 'verified');
  return verified.length ? { kind: 'challenge', user, factors: verified } : { kind: 'enroll', user };
}

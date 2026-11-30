/** Browser-safe rules shared by login, recovery and the server access gate. */
export const ADMIN_PASSWORD_MIN = 12;
export const ADMIN_PASSWORD_MAX = 128;
export const ADMIN_MFA_NAME = 'Painel da loja';

export function adminPasswordError(password: string, confirmation: string): string | null {
  if (password.length < ADMIN_PASSWORD_MIN) return `Use pelo menos ${ADMIN_PASSWORD_MIN} caracteres na nova senha.`;
  if (password.length > ADMIN_PASSWORD_MAX) return `Use no máximo ${ADMIN_PASSWORD_MAX} caracteres.`;
  if (password !== confirmation) return 'As senhas não coincidem.';
  return null;
}

export function requireAdminMfaClaim(claims: { aal?: unknown; sub?: unknown }): void {
  if (typeof claims.sub !== 'string' || !claims.sub) throw new Error('Sessão inválida. Entre novamente.');
  if (claims.aal !== 'aal2') throw new Error('Confirme o código do autenticador para acessar o painel.');
}

export function cleanAuthenticatorCode(value: string): string {
  return value.replace(/\D/g, '').slice(0, 6);
}

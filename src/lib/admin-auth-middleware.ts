import { createMiddleware } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { requireAdminMfaClaim } from './admin-security';

/** The generated base middleware verifies the JWT. Enforce the verified aal2
 * claim before ANY admin handler, including reads and signed media uploads.
 * Existing handlers retain their live admin-role and store ownership checks. */
export const requireAdminAuth = createMiddleware({ type: 'function' })
  .middleware([requireSupabaseAuth])
  .server(async ({ context, next }) => {
    setResponseHeader('Cache-Control', 'private, no-store');
    requireAdminMfaClaim(context.claims);
    return next();
  });

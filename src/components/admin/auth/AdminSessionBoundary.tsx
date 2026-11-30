import { useEffect, type ReactNode } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { readAdminSession } from '@/lib/admin-session';

/** Clear cached private data when a session ends or loses its second factor. */
export function AdminSessionBoundary({ children }: { children: ReactNode }) {
  const navigate = useNavigate(), cache = useQueryClient();
  useEffect(() => {
    let active = true;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const { data } = supabase.auth.onAuthStateChange(event => {
      if (!['SIGNED_OUT', 'SIGNED_IN', 'TOKEN_REFRESHED'].includes(event)) return;
      const timer = setTimeout(() => {
        timers.delete(timer);
        void (async () => {
          try {
            const current = event === 'SIGNED_OUT' ? { kind: 'signed_out' } : await readAdminSession();
            if (active && current.kind !== 'ready') { await cache.cancelQueries(); cache.clear(); await navigate({ to: '/auth', replace: true }); }
          } catch { if (active) { cache.clear(); await navigate({ to: '/auth', replace: true }); } }
        })();
      }, 0);
      timers.add(timer);
    });
    return () => { active = false; data.subscription.unsubscribe(); timers.forEach(clearTimeout); };
  }, [cache, navigate]);
  return children;
}

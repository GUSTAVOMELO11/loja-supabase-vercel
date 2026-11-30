import { createFileRoute } from '@tanstack/react-router';
import { AdminAccessPage } from '@/components/admin/auth/AdminAccessPage';

export const Route = createFileRoute('/auth')({
  head: () => ({ meta: [
    { title: 'Acesso administrativo | Painel da loja' },
    { name: 'description', content: 'Acesso restrito ao painel de gestão.' },
    { name: 'robots', content: 'noindex, nofollow' },
    { name: 'referrer', content: 'no-referrer' },
  ] }),
  component: AdminAccessPage,
});

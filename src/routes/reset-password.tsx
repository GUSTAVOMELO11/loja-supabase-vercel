import { createFileRoute } from '@tanstack/react-router';
import { AdminAccessPage } from '@/components/admin/auth/AdminAccessPage';

export const Route = createFileRoute('/reset-password')({
  head: () => ({ meta: [
    { title: 'Criar nova senha | Painel da loja' },
    { name: 'robots', content: 'noindex, nofollow' },
    { name: 'referrer', content: 'no-referrer' },
  ] }),
  component: () => <AdminAccessPage resetPassword />,
});

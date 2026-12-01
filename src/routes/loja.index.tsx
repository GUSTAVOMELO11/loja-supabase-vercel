import { storefrontAliasHref } from '@/lib/storefront-urls';
import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/loja/')({
  beforeLoad: ({ location }) => {
    throw redirect({ href: storefrontAliasHref(location.href) ?? '/', statusCode: 308, replace: true });
  },
});

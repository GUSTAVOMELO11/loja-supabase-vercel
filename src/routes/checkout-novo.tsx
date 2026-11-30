import { createFileRoute, redirect } from '@tanstack/react-router';
import { CHECKOUT_PATH } from '@/lib/checkout-route';

/** Keep previously shared checkout and Pix URLs working. */
export const Route = createFileRoute('/checkout-novo')({
  beforeLoad: ({ location }) => {
    throw redirect({ to: CHECKOUT_PATH, search: location.search, statusCode: 301, replace: true });
  },
});
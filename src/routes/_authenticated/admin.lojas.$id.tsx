import { createFileRoute, redirect } from "@tanstack/react-router";

// Retired settings page: old bookmarks return to the same store dashboard.
export const Route = createFileRoute("/_authenticated/admin/lojas/$id")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/admin/loja/$storeId", params: { storeId: params.id }, replace: true });
  },
});

import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { readAdminSession } from "@/lib/admin-session";
import { AdminSessionBoundary } from "@/components/admin/auth/AdminSessionBoundary";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const session = await readAdminSession();
    if (session.kind !== 'ready') throw redirect({ to: "/auth" });
    return { user: session.user };
  },
  component: () => <AdminSessionBoundary><Outlet /></AdminSessionBoundary>,
});

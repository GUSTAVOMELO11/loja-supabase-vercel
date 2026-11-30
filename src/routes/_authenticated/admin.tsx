import { storeHomePath } from '@/lib/storefront-urls';
import { useState } from "react";
import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getAdminStore } from "@/lib/admin.functions";
import {
  LogOut,
  Menu,
  MessageCircle,
  ShoppingCart,
  ExternalLink,
  LayoutDashboard,
  Headphones,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { StoreInformation } from "@/components/admin/StoreInformation";
import { AdminMark } from "@/components/admin/AdminBanner";

export const Route = createFileRoute("/_authenticated/admin")({
  component: AdminLayout,
});

const NAV = [
  { to: "/admin/pedidos", label: "Pedidos", icon: ShoppingCart },
  { to: "/admin/pix", label: "Recuperação PIX", icon: MessageCircle },
  { to: "/admin/assistencia", label: "Assistência técnica", icon: Headphones },
] as const;

function AdminLayout() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  // location changes before lazy destination content commits; use mounted matches
  // so the current dashboard never loses its administrative shell in between.
  const view = useRouterState({ select: (state) => ({
    editor: state.matches.some((match) => match.routeId === "/_authenticated/admin/editor"),
    selector: state.matches.some((match) => match.routeId === "/_authenticated/admin/"),
  }) });

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  if (view.editor) return <Outlet />;
  if (view.selector) return <div className="admin-premium min-h-screen bg-background text-foreground"><Outlet /></div>;

  return (
    <div className="admin-premium min-h-screen bg-background text-foreground">
      {/* Barra superior mobile */}
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-border bg-card px-3 py-2.5 lg:hidden">
        <Button
          variant="outline" size="icon"
          aria-label="Abrir menu"
          onClick={() => setMenuOpen(true)}
          className="grid size-9 place-items-center rounded-lg border border-border"
        >
          <Menu size={18} />
        </Button>
        <Link to="/admin" className="flex items-center gap-2 text-[15px] font-semibold"><AdminMark />Painel de gestão</Link>
        <span className="min-w-0 flex-1 truncate text-right text-[11px] text-muted-foreground">Gustavo</span>
      </header>

      {/* Sidebar desktop */}
      <aside className="admin-sidebar fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-border bg-card lg:flex">
        <SidebarContent email={user.email ?? ""} onSignOut={signOut} />
      </aside>

      {/* Menu mobile */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="admin-premium admin-sidebar w-72 p-0">
          <SheetTitle className="sr-only">Menu do painel</SheetTitle>
          <SidebarContent email={user.email ?? ""} onSignOut={signOut} onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="lg:pl-60">
        <Outlet />
      </div>
    </div>
  );
}

function SidebarContent({ email, onSignOut, onNavigate }: { email: string; onSignOut: () => void; onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const storeId = useRouterState({ select: (r) => {
    const match = r.location.pathname.match(/^\/admin\/loja\/([^/]+)/);
    const search = r.location.search as { store_id?: string };
    return match?.[1] ?? search.store_id;
  } });

  const isActive = (to: string) => pathname === to || pathname.startsWith(`${to}/`);
  const loadStore = useServerFn(getAdminStore);
  const { data: storeData } = useQuery({ queryKey: ["admin-store", storeId], enabled: Boolean(storeId), queryFn: () => {
    if (!storeId) throw new Error("Selecione uma loja.");
    return loadStore({ data: { id: storeId } });
  } });

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border px-4 py-4">
        <Link to="/admin" onClick={onNavigate} className="admin-brand flex items-center gap-2.5 text-[15px] font-semibold"><AdminMark />Painel de gestão</Link>
        <div className="admin-profile mt-5 flex items-center gap-3 rounded-lg border border-border bg-secondary p-3"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft font-bold text-primary">G</span><div><p className="text-sm font-bold">Gustavo</p><p className="text-[11px] text-muted-foreground">Administrador</p></div></div>
      </div>

      <nav className="admin-navigation flex-1 space-y-2 overflow-y-auto px-3 py-5">
        {storeId && <Link to="/admin/loja/$storeId" params={{ storeId }} onClick={onNavigate} aria-current={pathname === `/admin/loja/${storeId}` ? "page" : undefined} className="admin-nav-item flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-muted-foreground hover:text-foreground"><LayoutDashboard size={17} />Visão geral</Link>}
        {NAV.map(({ to, label, icon: Icon }) => {
          const active = isActive(to);
          return (
            <Link
              key={to}
              to={to}
              search={{ store_id: storeId }}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`admin-nav-item flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-bold transition-colors ${
                active ? "bg-primary-soft text-primary" : "text-muted-foreground hover:bg-surface hover:text-foreground"
              }`}
            >
              <Icon size={17} />
              {label}
            </Link>
          );
        })}
        <StoreInformation storeId={storeId} />
      </nav>

      <div className="space-y-0.5 border-t border-border p-2">
        {storeData && <a
          href={storeHomePath(storeData.store.slug)}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-bold text-muted-foreground hover:bg-surface hover:text-foreground"
        >
          <ExternalLink size={17} /> Ver loja
        </a>}
        <Button
          variant="ghost"
          onClick={onSignOut}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-bold text-muted-foreground hover:bg-surface hover:text-foreground"
        >
          <LogOut size={17} /> Sair
        </Button>
      </div>
    </div>
  );
}

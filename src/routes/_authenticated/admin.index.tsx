import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Loader2, LogOut, Plus, Store } from "lucide-react";

import { Button } from "@/components/ui/button";
import { AdminBanner, AdminMark } from "@/components/admin/AdminBanner";

import { supabase } from "@/integrations/supabase/client";
import { createStore, listAdminStores } from "@/lib/admin.functions";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({
    meta: [
      { title: "Minhas lojas | Administração" },
      { name: "description", content: "Escolha a loja que deseja administrar ou crie uma nova." },
      { property: "og:title", content: "Minhas lojas" },
      { property: "og:description", content: "Seleção de lojas do painel." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: StoreSelector,
});

function StoreSelector() {
  const load = useServerFn(listAdminStores);
  const create = useServerFn(createStore);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ["admin-stores"], queryFn: () => load() });
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function signOut() {
    qc.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  async function submit() {
    setBusy(true); setMsg("");
    const r = await create({ data: { name } }).catch(() => ({ ok: false as const, error: "Não foi possível criar a loja." }));
    setBusy(false);
    if (!r.ok) return setMsg(r.error);
    await qc.invalidateQueries({ queryKey: ["admin-stores"] });
    void navigate({ to: "/admin/loja/$storeId", params: { storeId: r.id } });
  }

  const stores = data?.stores ?? [];
  const active = stores.filter((s) => s.active).length;
  const firstName = "Gustavo";

  return (
    <div className="admin-premium min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-[900px] items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2">
            <AdminMark />
            <span className="text-[15px] font-semibold">Painel de gestão</span>
          </div>
          <Button variant="ghost" onClick={signOut}><LogOut size={15} /> Sair</Button>
        </div>
      </header>

      <main className="mx-auto max-w-[900px] px-4 py-12 text-center">
        <div className="mb-8"><AdminBanner /></div>
        <h1 className="text-[26px] font-extrabold tracking-tight sm:text-[32px]">
          Olá{firstName ? ` ${firstName}` : ""}, seja bem-vindo ao seu <span className="text-primary">Painel</span>!
        </h1>
        <p className="mt-2 text-[13.5px] text-muted-foreground">Selecione uma loja para acessar o painel, ou crie uma nova.</p>
        <p className="mt-1 text-[11.5px] text-muted-foreground">{active}/{stores.length} lojas ativas</p>
        <Button size="lg" onClick={() => setOpen(true)} className="mt-6">
          <Plus size={16} /> Nova loja
        </Button>

        {isLoading && <Loader2 className="mx-auto mt-10 animate-spin text-muted-foreground" />}
        {error && <p className="mt-10 text-[13px] font-bold">Acesso restrito ao administrador.</p>}

        <div className="mt-10 grid gap-3 text-left sm:grid-cols-2">
          {stores.map((s) => (
            <Link key={s.id} to="/admin/loja/$storeId" params={{ storeId: s.id }}
              className="admin-store-card group flex items-center gap-4 rounded-lg border border-border bg-card p-5 transition-colors hover:border-primary/60 hover:bg-secondary">
              <span className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-secondary text-primary">
                {s.logo_url || s.avatar_url ? <img src={s.avatar_url || s.logo_url || undefined} alt="" className="size-full object-contain" /> : <Store size={19} />}
                <span className={`absolute right-0.5 top-0.5 size-2.5 rounded-full ${s.active ? "bg-success" : "bg-muted-foreground"}`} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-bold">{s.name}</span>
                <span className="block text-[11.5px] text-muted-foreground">
                  {s.active ? "Ativa" : "Inativa"}{s.created_at ? ` · ${new Date(s.created_at).toLocaleDateString("pt-BR")}` : ""}
                </span>
              </span>
              <ChevronRight size={16} className="text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      </main>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="admin-premium">
          <DialogHeader><DialogTitle>Nova loja</DialogTitle></DialogHeader>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome da loja" className="w-full rounded-lg border border-border bg-background px-3 py-2 text-[14px]" />
          <p className="text-[12px] text-muted-foreground">A loja é criada inativa. Você ativa quando estiver pronta.</p>
          {msg && <p className="text-[12px] font-bold text-destructive">{msg}</p>}
          <Button disabled={busy || name.trim().length < 2} onClick={submit}>
            {busy ? "Criando..." : "Criar loja"}
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

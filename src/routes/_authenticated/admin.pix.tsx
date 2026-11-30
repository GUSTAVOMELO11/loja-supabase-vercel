import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";

import { PixRecoveryMetricsPanel } from "@/components/admin/PixRecoveryMetrics";

export const Route = createFileRoute("/_authenticated/admin/pix")({
  validateSearch: z.object({ store_id: z.string().uuid().optional().catch(undefined) }),
  head: () => ({
    meta: [
      { title: "Recuperação PIX | Administração" },
      { name: "description", content: "Métricas e status da recuperação automática de PIX pendente." },
      { property: "og:title", content: "Recuperação PIX" },
      { property: "og:description", content: "Recuperação de PIX pendente." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  errorComponent: ({ error }: { error: unknown }) => <p className="p-6 text-center text-[14px] font-bold">{error instanceof Error ? error.message : "Erro ao carregar."}</p>,
  component: PixPage,
});

function PixPage() {
  const { store_id } = Route.useSearch();
  if (!store_id) return <main className="p-6"><Link to="/admin">Selecione uma loja</Link></main>;
  return (
    <main className="mx-auto max-w-[1100px] space-y-3 px-3 py-5 sm:px-5">
      <div>
        <h1 className="text-[20px] font-extrabold tracking-tight">Recuperação PIX</h1>
        <p className="text-[12.5px] text-muted-foreground">Acompanhe os lembretes automáticos de PIX pendente enviados por WhatsApp.</p>
      </div>
      <PixRecoveryMetricsPanel key={store_id} storeId={store_id} />
    </main>
  );
}

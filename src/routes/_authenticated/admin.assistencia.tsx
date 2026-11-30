import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { ServiceTicketsPanel } from "@/components/admin/ServiceTicketsPanel";
export const Route = createFileRoute("/_authenticated/admin/assistencia")({
  validateSearch: (s) =>
    z.object({ store_id: z.string().uuid().optional().catch(undefined) }).parse(s),
  head: () => ({
    meta: [
      { title: "Assistência técnica | Administração" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AssistancePage,
});
function AssistancePage() {
  const { store_id } = Route.useSearch();
  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      {store_id ? (
        <>
          <Link
            to="/admin/loja/$storeId"
            params={{ storeId: store_id }}
            className="inline-block text-sm text-muted-foreground"
          >
            ← Voltar à loja
          </Link>
          <ServiceTicketsPanel key={store_id} storeId={store_id} />
        </>
      ) : (
        <>
          <h1 className="text-2xl font-semibold">Assistência técnica</h1>
          <p>Selecione uma loja para consultar os chamados.</p>
          <Link to="/admin" className="inline-block text-primary">
            Selecionar loja
          </Link>
        </>
      )}
    </main>
  );
}

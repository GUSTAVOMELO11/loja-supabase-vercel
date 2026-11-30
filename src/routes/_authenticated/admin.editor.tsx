import { z } from "zod";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";

import { ThemeEditor } from "@/components/admin/ThemeEditor";

export const Route = createFileRoute("/_authenticated/admin/editor")({
  validateSearch: z.object({ store_id: z.string().uuid().optional().catch(undefined), pagina: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Editor Visual | Administração" },
      { name: "description", content: "Personalize a aparência da loja com pré-visualização em tempo real, versões e publicação." },
      { property: "og:title", content: "Editor Visual" },
      { property: "og:description", content: "Editor visual da loja." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  errorComponent: ({ error }: { error: unknown }) => <p className="p-6 text-center text-[14px] font-bold">{error instanceof Error ? error.message : "Erro ao carregar."}</p>,
  component: EditorPage,
});

function EditorPage() {
  const { store_id, pagina } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  if (!store_id) return <main className="p-6"><Link to="/admin">Selecione uma loja</Link></main>;
  return <ThemeEditor key={store_id} storeId={store_id} onStoreChange={(id) => void navigate({ to: "/admin/editor", search: { store_id: id } })} initialPage={pagina} onPageChange={(id) => { if (id !== pagina) void navigate({ search: (prev) => ({ ...prev, pagina: id }), replace: true }); }} />;
}

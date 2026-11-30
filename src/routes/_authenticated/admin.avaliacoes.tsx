import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

export const Route = createFileRoute("/_authenticated/admin/avaliacoes")({
  validateSearch: z.object({ store_id: z.string().uuid().optional().catch(undefined) }),
  beforeLoad: ({ search }) => {
    if (search.store_id) throw redirect({ to: "/admin/editor", search: { store_id: search.store_id }, replace: true });
    throw redirect({ to: "/admin", replace: true });
  },
  head: () => ({
    meta: [
      { title: "Avaliações | Administração" },
      { name: "description", content: "Gerencie as avaliações dos produtos: editar, ocultar e excluir." },
      { property: "og:title", content: "Avaliações" },
      { property: "og:description", content: "Gestão de avaliações." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
});

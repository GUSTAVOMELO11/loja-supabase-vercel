import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

export const Route = createFileRoute("/_authenticated/admin/produtos")({
  validateSearch: z.object({ store_id: z.string().uuid().optional().catch(undefined) }),
  beforeLoad: ({ search }) => {
    if (search.store_id) throw redirect({ to: "/admin/editor", search: { store_id: search.store_id }, replace: true });
    throw redirect({ to: "/admin", replace: true });
  },
  head: () => ({
    meta: [
      { title: "Produtos | Administração" },
      { name: "description", content: "Cadastre, edite e organize os produtos das lojas." },
      { property: "og:title", content: "Produtos" },
      { property: "og:description", content: "Gestão de produtos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
});

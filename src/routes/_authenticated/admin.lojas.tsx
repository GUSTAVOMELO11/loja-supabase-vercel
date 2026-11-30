import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

export const Route = createFileRoute("/_authenticated/admin/lojas")({
  validateSearch: z.object({ store_id: z.string().uuid().optional().catch(undefined) }),
  beforeLoad: ({ search }) => {
    if (search.store_id) throw redirect({ to: "/admin/editor", search: { store_id: search.store_id }, replace: true });
    throw redirect({ to: "/admin", replace: true });
  },
  head: () => ({
    meta: [
      { title: "Lojas | Administração" },
      { name: "description", content: "Crie e gerencie as lojas: endereço, identidade, políticas e integrações." },
      { property: "og:title", content: "Lojas" },
      { property: "og:description", content: "Gestão das lojas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
});

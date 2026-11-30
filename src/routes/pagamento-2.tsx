import { createFileRoute, redirect } from "@tanstack/react-router";

/** Endereço antigo do Checkout 2 (removido): leva ao checkout atual, mantendo o pedido Pix aberto. */
export const Route = createFileRoute("/pagamento-2")({
  validateSearch: (s: Record<string, unknown>): { pedido?: string } => (typeof s["pedido"] === "string" && s["pedido"] ? { pedido: s["pedido"] } : {}),
  beforeLoad: ({ search }) => { throw redirect({ to: "/pagamento", search: search.pedido ? { pedido: search.pedido } : {}, replace: true }); },
});

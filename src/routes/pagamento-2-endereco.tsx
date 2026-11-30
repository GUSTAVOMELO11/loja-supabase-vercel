import { createFileRoute, redirect } from "@tanstack/react-router";

/** Endereço antigo da etapa de endereço do Checkout 2 (removido): leva ao checkout atual. */
export const Route = createFileRoute("/pagamento-2-endereco")({
  beforeLoad: () => { throw redirect({ to: "/pagamento", search: {}, replace: true }); },
});

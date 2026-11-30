import { useRouter } from "@tanstack/react-router";

/** Falha temporária ao carregar o produto: mensagem curta com botão para tentar de novo. */
export function ProductLoadError({ reset }: { reset: () => void }) {
  const router = useRouter();
  return (
    <div className="grid min-h-screen place-items-center px-6 text-center">
      <div>
        <p className="text-[14px] text-muted-foreground">Não conseguimos carregar o produto agora.</p>
        <button
          type="button"
          onClick={() => { void router.invalidate(); reset(); }}
          className="mt-4 inline-flex items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground"
        >
          Tentar novamente
        </button>
      </div>
    </div>
  );
}

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Info, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { storeInformation } from "@/lib/admin.functions";

export function StoreInformation({ storeId }: { storeId: string | undefined }) {
  const [open, setOpen] = useState(false);
  const load = useServerFn(storeInformation);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["store-information", storeId],
    enabled: open && Boolean(storeId),
    queryFn: () => {
      if (!storeId) throw new Error("Selecione uma loja para consultar as informações.");
      return load({ data: { store_id: storeId } });
    },
  });
  return <>
    <Button variant="ghost" aria-expanded={open} onClick={() => setOpen(true)} className="admin-nav-item flex w-full justify-start gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-bold text-muted-foreground hover:bg-surface hover:text-foreground"><Info size={17} />Informações da loja</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="admin-premium max-h-[85dvh] overflow-y-auto bg-card text-foreground sm:max-w-xl">
        <DialogHeader><DialogTitle>Informações da loja</DialogTitle><DialogDescription>Cadastro e vendas pagas por produto · todo o período</DialogDescription></DialogHeader>
        {!storeId ? <p className="text-sm text-muted-foreground">Selecione uma loja na tela inicial para consultar suas informações.</p>
          : isLoading ? <div className="grid place-items-center py-10"><Loader2 className="animate-spin text-primary" aria-label="Carregando informações" /></div>
          : error ? <div className="space-y-3"><p className="text-sm text-destructive">{error.message}</p><Button variant="outline" onClick={() => void refetch()}>Tentar novamente</Button></div>
          : data ? <div className="space-y-5">
            <dl className="grid grid-cols-2 gap-4 border-b border-border pb-4 text-sm">
              <div className="col-span-2"><dt className="text-muted-foreground">Nome da loja</dt><dd className="break-words font-bold">{data.store.name}</dd></div>
              <div><dt className="text-muted-foreground">Data de criação</dt><dd className="font-semibold">{new Date(data.store.created_at).toLocaleDateString("pt-BR", { timeZone: "America/Fortaleza" })}</dd></div>
              <div><dt className="text-muted-foreground">Produtos cadastrados</dt><dd className="font-semibold">{data.product_count}</dd></div>
            </dl>
            <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-border text-muted-foreground"><th className="py-2 text-left font-medium">Produto</th><th className="px-2 py-2 text-right font-medium">Vendas pagas</th><th className="py-2 text-right font-medium">Unidades</th></tr></thead><tbody>{data.products.map((product) => <tr key={product.id} className="border-b border-border"><td className="max-w-52 break-words py-3 pr-2 font-semibold">{product.name}</td><td className="px-2 py-3 text-right tnum">{product.sales}</td><td className="py-3 text-right tnum">{product.units}</td></tr>)}</tbody></table></div>
            {!data.products.length && <p className="text-sm text-muted-foreground">Nenhum produto cadastrado nesta loja.</p>}
          </div> : null}
      </DialogContent>
    </Dialog>
  </>;
}
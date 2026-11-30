import { useEffect } from "react";

/** Só guardamos no navegador o token de acesso do pedido e a loja — nada sensível. */
type Ref = { token: string; store_id: string; at: number };
const KEY = "loja:pix-orders";
const ACTIVE = "loja:active-store";
const EVT = "loja:pix-orders-change";

function read(): Ref[] {
  if (typeof window === "undefined") return [];
  try {
    return (JSON.parse(window.localStorage.getItem(KEY) ?? "[]") as Ref[]).filter(
      (r) => r && r.token,
    );
  } catch {
    return [];
  }
}
/** Only tokens already held by this browser for the selected store may authorize renewal. */
export function rememberedPixTokens(storeId: string): string[] {
  return read().filter(r => r.store_id === storeId).map(r => r.token).slice(0, 10);
}

function write(list: Ref[]) {
  window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, 10)));
  window.dispatchEvent(new Event(EVT));
}

export function rememberPixOrder(token: string | undefined, storeId: string) {
  if (typeof window === "undefined" || !token) return;
  const list = read().filter((r) => r.token !== token);
  write([{ token, store_id: storeId, at: Date.now() }, ...list]);
}

/** Marca a loja ativa sem exibir avisos ou buscar pedidos. */
export function useMarkActiveStore(storeId: string | null | undefined) {
  useEffect(() => {
    if (!storeId) return;
    window.sessionStorage.setItem(ACTIVE, storeId);
    window.dispatchEvent(new Event(EVT));
  }, [storeId]);
}

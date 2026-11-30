import { useCallback, useEffect, useState } from "react";
import { cartItemsSchema, draftCartItems, withCartItems, type CartItem } from "./cart-items";

export type CheckoutDraft = {
  store_id?: string | undefined;
  items?: CartItem[];
  slug: string;
  quantity: number;
  variant: Record<string, string>;
  shipping_id: string;
  customer: { name: string; email: string; phone: string; document: string };
  address: {
    cep: string;
    street: string;
    number: string;
    complement: string;
    district: string;
    city: string;
    state: string;
  };
};

const KEY = "loja:checkout";

export const emptyDraft: CheckoutDraft = {
  slug: "",
  quantity: 1,
  variant: {},
  shipping_id: "gratis",
  customer: { name: "", email: "", phone: "", document: "" },
  address: { cep: "", street: "", number: "", complement: "", district: "", city: "", state: "" },
};

export function readDraft(): CheckoutDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as CheckoutDraft;
    if (!value || typeof value !== "object") return null;
    const draft = {
      ...emptyDraft,
      ...value,
      customer: { ...emptyDraft.customer, ...value.customer },
      address: { ...emptyDraft.address, ...value.address },
    };
    if (Array.isArray(value.items)) {
      if (value.items.length === 0) return withCartItems(draft, []);
      const parsed = cartItemsSchema.safeParse(value.items);
      return parsed.success ? withCartItems(draft, parsed.data) : withCartItems(draft, []);
    }
    return draft;
  } catch {
    return null;
  }
}

export function writeDraft(draft: CheckoutDraft) {
  if (typeof window === "undefined") return;
  const normalized = Array.isArray(draft.items) ? withCartItems(draft, draft.items) : draft;
  window.localStorage.setItem(KEY, JSON.stringify(normalized));
  setCartCount(draftCartItems(normalized).reduce((s, i) => s + i.quantity, 0));
  window.dispatchEvent(new Event("loja:checkout-change"));
}

export function clearDraft() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(KEY);
  setCartCount(0);
  window.dispatchEvent(new Event("loja:checkout-change"));
}

/** Carrinho/rascunho do checkout persistido no navegador. */
export function useCheckoutDraft() {
  const [draft, setDraft] = useState<CheckoutDraft | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setDraft(readDraft());
    setReady(true);
    const sync = () => setDraft(readDraft());
    window.addEventListener("loja:checkout-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("loja:checkout-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const update = useCallback((patch: Partial<CheckoutDraft>) => {
    const current = readDraft() ?? emptyDraft;
    const next = { ...current, ...patch };
    // Compatibilidade com callers antigos que editam só a primeira linha.
    if (
      current.items &&
      !patch.items &&
      (patch.quantity !== undefined || patch.variant !== undefined)
    ) {
      next.items = current.items.map((item, i) =>
        i === 0 ? { ...item, quantity: next.quantity, variant: next.variant } : item,
      );
    }
    writeDraft(next);
  }, []);

  return { draft, ready, update };
}

const CART_KEY = "loja:cart-count";

export function bumpCart(qty = 1) {
  if (typeof window === "undefined") return;
  const current = Number(window.localStorage.getItem(CART_KEY) ?? "0");
  window.localStorage.setItem(CART_KEY, String(Math.max(0, current + qty)));
  window.dispatchEvent(new Event("loja:cart-change"));
}

export function useCartCount(storeId?: string) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const read = () => {
      const draft = readDraft();
      setCount(
        draft && (!storeId || !draft.store_id || draft.store_id === storeId)
          ? draftCartItems(draft).reduce((s, i) => s + i.quantity, 0)
          : 0,
      );
    };
    read();
    window.addEventListener("loja:cart-change", read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener("loja:cart-change", read);
      window.removeEventListener("storage", read);
    };
  }, [storeId]);
  return count;
}

/** Define o número do ícone do carrinho (Carrinho Lateral Clean: espelha a quantidade do rascunho). */
export function setCartCount(qty: number) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CART_KEY, String(Math.max(0, Math.floor(qty) || 0)));
  window.dispatchEvent(new Event("loja:cart-change"));
}

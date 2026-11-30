import { useEffect, useState } from "react";
import { ChevronRight, Truck } from "lucide-react";
import { CustomerProtection } from "./CustomerProtection";
import type { CustomerProtectionSettings } from "@/lib/customer-protection";

import { brl } from "@/lib/format";
import { resolveShipping, initialShippingId, getEstimatedDeliveryRange, type StoreShippingSettings } from "@/lib/shipping";
import type { Product } from "@/lib/product-types";

export function DeliveryCard({ product, protectionSettings, shippingSettings }: { product: Product; protectionSettings?: CustomerProtectionSettings | undefined; shippingSettings?: StoreShippingSettings | undefined }) {
  const shipping = resolveShipping(shippingSettings);
  const pending = !initialShippingId(shippingSettings);
  const showReferencePrice = shipping.currentPrice === 0 && shipping.originalPrice > 0;
  const { protection } = product;
  const [open, setOpen] = useState(false);
  // Data calculada só no navegador para não divergir entre servidor e cliente.
  const [range, setRange] = useState<ReturnType<typeof getEstimatedDeliveryRange> | null>(null);
  useEffect(() => setRange(getEstimatedDeliveryRange(undefined, shippingSettings)), [shippingSettings]);

  return (
    <section className="bg-card px-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-3 text-left"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Truck size={17} className="shrink-0 text-foreground/80" />
            <span className="shrink-0 rounded bg-success-soft px-1.5 py-[1px] text-[13px] font-semibold text-success">
              {pending ? "Opções de frete" : shipping.currentPrice === 0 ? "Frete grátis" : `Frete ${brl(shipping.currentPrice)}`}
            </span>
            <span className="min-w-0 truncate text-[13px] text-foreground/90">
              {pending ? "Escolha no checkout" : `Chegará entre ${range?.compact ?? "…"}`}
            </span>
          </div>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Taxa de envio: <span className={showReferencePrice && !pending ? "line-through tnum" : "tnum"}>{pending ? "Confira no checkout" : brl(showReferencePrice ? shipping.originalPrice : shipping.currentPrice)}</span>
          </p>
        </div>
        <ChevronRight
          size={17}
          className={`shrink-0 text-foreground/70 transition-transform ${open ? "rotate-90" : ""}`}
        />
      </button>

      {open && (
        <div className="-mt-1 mb-3 flex items-center justify-between gap-3 rounded-xl bg-surface px-3 py-2.5 text-[12.5px]">
          <span className="min-w-0 text-muted-foreground">
            <strong className="block font-semibold uppercase text-foreground">{pending ? "Opções de entrega" : shipping.name}</strong>
            <span className="block text-[12px]">{pending ? "Escolha o frete ao finalizar a compra." : `Chegará entre ${range?.compact ?? "…"}`}</span>
          </span>
          <span className="shrink-0 tnum">
            {showReferencePrice && !pending && <span className="mr-1.5 text-[11.5px] text-muted-foreground line-through">{brl(shipping.originalPrice)}</span>}
            {!pending && <strong className="font-semibold text-success">{shipping.currentPrice === 0 ? "Grátis" : brl(shipping.currentPrice)}</strong>}
          </span>
        </div>
      )}

      <CustomerProtection protection={protection} settings={protectionSettings} />
    </section>
  );
}

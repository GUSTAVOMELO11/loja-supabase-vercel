import { useEffect, useState } from "react";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { shippingMethodDrafts, type ShippingMethod } from "@/lib/shipping";
import { brl } from "@/lib/format";
import type { HomeSettings } from "@/lib/product-types";
import type { HomeDraftPatch } from "@/lib/checkout-editor-draft";

const money = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");
type MethodPatch =
  | Partial<Omit<ShippingMethod, "id">>
  | ((current: ShippingMethod) => Partial<Omit<ShippingMethod, "id">>);

function ShippingFields({
  rule,
  update,
}: {
  rule: ShippingMethod;
  update: (patch: MethodPatch) => void;
}) {
  const [price, setPrice] = useState(() => money(rule.price_cents));
  const [focused, setFocused] = useState(false);
  const [dayFocus, setDayFocus] = useState<"min" | "max" | null>(null);
  const [minimum, setMinimum] = useState(() => String(rule.min_days));
  const [maximum, setMaximum] = useState(() => String(rule.max_days));
  useEffect(() => {
    if (dayFocus !== "min") setMinimum(String(rule.min_days));
    if (dayFocus !== "max") setMaximum(String(rule.max_days));
  }, [dayFocus, rule.min_days, rule.max_days]);
  useEffect(() => {
    if (!focused) setPrice(money(rule.price_cents));
  }, [rule.price_cents, focused]);
  function editPrice(value: string) {
    const text = value.trim().replace(/\s/g, "");
    const normalized = text.includes(",") ? text.replace(/\./g, "") : text;
    if (!/^\d{0,6}([,.]\d{0,2})?$/.test(normalized)) return;
    const amount = ["", ",", "."].includes(normalized) ? 0 : Number(normalized.replace(",", "."));
    if (!Number.isFinite(amount) || amount > 100_000) return;
    setPrice(normalized);
    update({ price_cents: Math.round(amount * 100) });
  }
  function editDays(value: string, isMinimum: boolean) {
    if (value === "") {
      if (isMinimum) setMinimum("");
      else setMaximum("");
      return;
    }
    const days = Number(value);
    if (!Number.isInteger(days) || days < 0 || days > 365) return;
    if (isMinimum) setMinimum(value);
    else setMaximum(value);
    update((current) =>
      isMinimum
        ? { min_days: days, max_days: Math.max(days, current.max_days) }
        : { min_days: Math.min(days, current.min_days), max_days: days },
    );
  }
  return (
    <div className="space-y-3 border-t border-border p-3">
      <label className="block space-y-1 text-xs font-medium">
        <span>Nome do frete</span>
        <Input
          aria-label="Nome do frete"
          value={rule.name}
          maxLength={80}
          onChange={(e) => update({ name: e.currentTarget.value })}
        />
      </label>
      <label className="block space-y-1 text-xs font-medium">
        <span>Descrição curta (opcional)</span>
        <Input
          aria-label="Descrição curta (opcional)"
          value={rule.description ?? ""}
          maxLength={120}
          placeholder="Ex.: Envio rápido"
          onChange={(e) => update({ description: e.currentTarget.value })}
        />
      </label>
      <label className="block space-y-1 text-xs font-medium">
        <span>Preço do frete (R$)</span>
        <Input
          aria-label="Preço do frete (R$)"
          inputMode="decimal"
          value={price}
          placeholder="0,00"
          maxLength={12}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => editPrice(e.currentTarget.value)}
        />
        <span className="block text-[11px] font-normal text-muted-foreground">
          Use 0,00 para frete grátis. O valor é cobrado uma vez por pedido.
        </span>
      </label>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full text-xs"
        onClick={() => {
          setPrice("0,00");
          update({ price_cents: 0 });
        }}
      >
        Definir como grátis
      </Button>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1 text-xs font-medium">
          <span>Prazo mínimo (dias)</span>
          <Input
            aria-label="Prazo mínimo (dias)"
            type="number"
            min={0}
            max={365}
            step={1}
            value={minimum}
            onFocus={() => setDayFocus("min")}
            onBlur={() => setDayFocus(null)}
            onChange={(e) => editDays(e.currentTarget.value, true)}
          />
        </label>
        <label className="block space-y-1 text-xs font-medium">
          <span>Prazo máximo (dias)</span>
          <Input
            aria-label="Prazo máximo (dias)"
            type="number"
            min={0}
            max={365}
            step={1}
            value={maximum}
            onFocus={() => setDayFocus("max")}
            onBlur={() => setDayFocus(null)}
            onChange={(e) => editDays(e.currentTarget.value, false)}
          />
        </label>
      </div>
      <label className="block space-y-1 text-xs font-medium">
        <span>Contagem do prazo</span>
        <select
          aria-label="Contagem do prazo"
          className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
          value={rule.days_type ?? "calendar"}
          onChange={(e) => update({ days_type: e.currentTarget.value as "calendar" | "business" })}
        >
          <option value="calendar">Dias corridos</option>
          <option value="business">Dias úteis</option>
        </select>
      </label>
    </div>
  );
}

export function CheckoutShippingProperties({
  home,
  setHome,
}: {
  home: HomeSettings;
  setHome: (patch: HomeDraftPatch) => void;
}) {
  const methods = shippingMethodDrafts(home.shipping);
  const [expanded, setExpanded] = useState(methods[0]?.id);
  const defaultId =
    home.shipping?.default_id === null ? "" : (home.shipping?.default_id ?? methods[0]?.id ?? "");
  function update(id: string, patch: MethodPatch) {
    setHome((current) => {
      const list = shippingMethodDrafts(current.shipping);
      const rule = list.find((o) => o.id === id);
      if (!rule) return {};
      const next = typeof patch === "function" ? patch(rule) : patch;
      // Keep single-rule drafts compatible until the merchant adds another method.
      return {
        shipping: current.shipping?.options
          ? { ...current.shipping, options: list.map((o) => (o.id === id ? { ...o, ...next } : o)) }
          : { ...current.shipping, ...next },
      };
    });
  }
  function add() {
    const id = `frete-${crypto.randomUUID()}`;
    setHome((current) => {
      const list = shippingMethodDrafts(current.shipping);
      return {
        shipping: {
          ...current.shipping,
          default_id:
            current.shipping?.default_id !== undefined ? current.shipping.default_id : list[0]!.id,
          options: [
            ...list,
            {
              id,
              name: "Novo frete",
              price_cents: 0,
              min_days: 7,
              max_days: 12,
              days_type: "calendar",
            },
          ],
        },
      };
    });
    setExpanded(id);
  }
  function remove(id: string) {
    setHome((current) => {
      const list = shippingMethodDrafts(current.shipping);
      if (list.length <= 1) return {};
      const next = list.filter((o) => o.id !== id);
      return {
        shipping: {
          ...current.shipping,
          options: next,
          default_id:
            current.shipping?.default_id === id ? next[0]!.id : current.shipping?.default_id,
        },
      };
    });
    if (expanded === id) setExpanded(methods.find((o) => o.id !== id)?.id);
  }
  return (
    <div
      className="space-y-4 border-t border-border pt-4"
      role="group"
      aria-label="Configuração do frete"
    >
      <label className="block space-y-1 text-xs font-medium">
        <span>Frete pré-selecionado</span>
        <select
          aria-label="Frete pré-selecionado"
          className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
          value={defaultId}
          onChange={(e) => {
            const id = e.currentTarget.value || null;
            setHome((current) => ({ shipping: { ...current.shipping, default_id: id } }));
          }}
        >
          <option value="">Nenhum — cliente escolhe</option>
          {methods.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name || "Sem nome"}
            </option>
          ))}
        </select>
      </label>
      <h3 className="text-xs font-semibold">Modalidades de entrega</h3>
      <div className="space-y-2">
        {methods.map((rule, index) => (
          <div key={rule.id} className="overflow-hidden rounded-lg border border-border">
            <div className="flex items-center gap-1 p-2">
              <button
                type="button"
                aria-expanded={expanded === rule.id}
                aria-label={`Editar frete ${index + 1}: ${rule.name || "Sem nome"}`}
                className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs"
                onClick={() => setExpanded(expanded === rule.id ? undefined : rule.id)}
              >
                <ChevronDown
                  size={14}
                  className={`shrink-0 ${expanded === rule.id ? "rotate-180" : ""}`}
                />
                <span className="min-w-0 flex-1 break-words font-medium">
                  {rule.name || "Sem nome"}
                </span>
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {rule.price_cents === 0 ? "Grátis" : brl(rule.price_cents / 100)}
                </span>
              </button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 shrink-0"
                disabled={methods.length === 1}
                aria-label={`Remover frete ${index + 1}: ${rule.name || "Sem nome"}`}
                onClick={() => remove(rule.id)}
              >
                <Trash2 size={13} />
              </Button>
            </div>
            {expanded === rule.id && (
              <ShippingFields rule={rule} update={(patch) => update(rule.id, patch)} />
            )}
          </div>
        ))}
      </div>
      <Button type="button" variant="outline" size="sm" className="w-full gap-2" onClick={add}>
        <Plus size={14} />
        Adicionar frete
      </Button>
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        A prévia acompanha o rascunho. As opções, os preços e os prazos passam a valer na loja
        quando você publicar.
      </p>
    </div>
  );
}

import type { ShippingOption } from "./product-types";
import { z } from "zod";

/** Legacy option: its ID remains valid for existing carts and orders. */
export const SHIPPING = {
  id: "gratis",
  name: "Frete Expresso",
  originalPrice: 24.9,
  currentPrice: 0,
  minDeliveryDays: 7,
  maxDeliveryDays: 12,
} as const;
const idSchema = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const fields = {
  name: z.string().trim().min(1).max(80),
  description: z.string().max(120).optional(),
  price_cents: z.number().int().min(0).max(10_000_000),
  min_days: z.number().int().min(0).max(365),
  max_days: z.number().int().min(0).max(365),
  days_type: z.enum(["calendar", "business"]).optional(),
};
export const shippingMethodSchema = z.object({ id: idSchema, ...fields }).superRefine((v, ctx) => {
  if (v.min_days > v.max_days)
    ctx.addIssue({
      code: "custom",
      path: ["max_days"],
      message: "O prazo máximo deve ser igual ou maior que o mínimo.",
    });
});
export type ShippingMethod = z.infer<typeof shippingMethodSchema>;

/** Missing options keeps the published legacy rule; the list has no arbitrary count cap. */
export const storeShippingSchema = z
  .object({
    name: fields.name.optional(),
    description: fields.description,
    price_cents: fields.price_cents.optional(),
    min_days: fields.min_days.optional(),
    max_days: fields.max_days.optional(),
    days_type: fields.days_type,
    options: z.array(shippingMethodSchema).min(1).optional(),
    default_id: idSchema.nullable().optional(),
  })
  .superRefine((v, ctx) => {
    if ((v.min_days ?? SHIPPING.minDeliveryDays) > (v.max_days ?? SHIPPING.maxDeliveryDays))
      ctx.addIssue({
        code: "custom",
        path: ["max_days"],
        message: "O prazo máximo deve ser igual ou maior que o mínimo.",
      });
    const ids = (v.options ?? [{ id: SHIPPING.id }]).map((o) => o.id);
    if (new Set(ids).size !== ids.length)
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "Cada frete precisa de um identificador diferente.",
      });
    if (v.default_id && !ids.includes(v.default_id))
      ctx.addIssue({
        code: "custom",
        path: ["default_id"],
        message: "Escolha um dos fretes disponíveis como padrão.",
      });
  });
export type StoreShippingSettings = z.infer<typeof storeShippingSchema>;

/** Raw draft values remain editable while a field is temporarily incomplete. */
export function shippingMethodDrafts(settings?: StoreShippingSettings | null): ShippingMethod[] {
  return (
    settings?.options ?? [
      {
        id: SHIPPING.id,
        name: settings?.name ?? SHIPPING.name,
        price_cents: settings?.price_cents ?? 0,
        min_days: settings?.min_days ?? SHIPPING.minDeliveryDays,
        max_days: settings?.max_days ?? SHIPPING.maxDeliveryDays,
        ...(settings?.description !== undefined ? { description: settings.description } : {}),
        ...(settings?.days_type ? { days_type: settings.days_type } : {}),
      },
    ]
  );
}
export function shippingMethods(settings?: StoreShippingSettings | null): ShippingMethod[] {
  const parsed = storeShippingSchema.safeParse(settings ?? {});
  // Malformed multi-option data must never silently become a free method.
  if (!parsed.success) return settings?.options !== undefined ? [] : shippingMethodDrafts();
  return shippingMethodDrafts(parsed.data);
}
export function initialShippingId(settings?: StoreShippingSettings | null): string {
  if (settings?.default_id === null) return "";
  const methods = shippingMethods(settings);
  return methods.find((o) => o.id === settings?.default_id)?.id ?? methods[0]?.id ?? "";
}
export function selectedShippingOption(
  options: ShippingOption[],
  settings?: StoreShippingSettings | null,
  selectedId?: string,
): ShippingOption | null {
  return (
    options.find((o) => o.id === selectedId) ??
    options.find((o) => o.id === initialShippingId(settings)) ??
    null
  );
}
export function resolveShipping(settings?: StoreShippingSettings | null, selectedId?: string) {
  const methods = shippingMethods(settings);
  const value =
    methods.find((o) => o.id === selectedId) ??
    methods.find((o) => o.id === initialShippingId(settings)) ??
    methods[0] ??
    shippingMethodDrafts()[0]!;
  return {
    ...SHIPPING,
    id: value.id,
    name: value.name,
    currentPrice: value.price_cents / 100,
    originalPrice: settings?.options ? 0 : SHIPPING.originalPrice,
    minDeliveryDays: value.min_days,
    maxDeliveryDays: value.max_days,
    daysType: value.days_type ?? "calendar",
  };
}
const dayMonth = (d: Date) =>
  new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long" }).format(d);
const dayOnly = (d: Date) => new Intl.DateTimeFormat("pt-BR", { day: "numeric" }).format(d);
function addDays(now: Date, days: number, business: boolean) {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!business) date.setDate(date.getDate() + days);
  else
    for (let added = 0; added < days;) {
      date.setDate(date.getDate() + 1);
      if (date.getDay() !== 0 && date.getDay() !== 6) added++;
    }
  return date;
}
function deliveryRange(now: Date, min: number, max: number, business: boolean) {
  const start = addDays(now, min, business),
    end = addDays(now, max, business);
  const sameMonth =
    start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
  return {
    start,
    end,
    long: `${dayMonth(start)} e ${dayMonth(end)}`,
    compact: sameMonth
      ? `${dayOnly(start)} e ${dayMonth(end)}`
      : `${dayMonth(start)} e ${dayMonth(end)}`,
    short: sameMonth
      ? `${dayOnly(start)} a ${dayMonth(end)}`
      : `${dayMonth(start)} a ${dayMonth(end)}`,
  };
}
export function getEstimatedDeliveryRange(
  now: Date = new Date(),
  settings?: StoreShippingSettings,
) {
  const s = resolveShipping(settings);
  return deliveryRange(now, s.minDeliveryDays, s.maxDeliveryDays, s.daysType === "business");
}
export function shippingOptions(
  now: Date = new Date(),
  settings?: StoreShippingSettings,
): ShippingOption[] {
  return shippingMethods(settings).map((method) => {
    const range = deliveryRange(
      now,
      method.min_days,
      method.max_days,
      method.days_type === "business",
    );
    const modern = settings?.options !== undefined || !!method.description || !!method.days_type;
    const unit = method.days_type === "business" ? "úteis" : "corridos";
    return {
      id: method.id,
      label: method.name,
      price: method.price_cents / 100,
      eta: `Chegará entre ${range.compact}`,
      ...(method.description ? { description: method.description } : {}),
      ...(modern
        ? {
            deadline:
              method.min_days === method.max_days
                ? `Em ${method.max_days} dias ${unit}`
                : `Entre ${method.min_days} e ${method.max_days} dias ${unit}`,
          }
        : {}),
    };
  });
}

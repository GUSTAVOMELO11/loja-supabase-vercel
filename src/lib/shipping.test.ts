import { describe, expect, it } from "vitest";
import {
  getEstimatedDeliveryRange,
  initialShippingId,
  selectedShippingOption,
  resolveShipping,
  shippingOptions,
  storeShippingSchema,
} from "./shipping";

describe("store shipping", () => {
  const options = [
    { id: "gratis", name: "Entrega econômica", price_cents: 0, min_days: 6, max_days: 9 },
    { id: "express", name: "Entrega expressa", description: "Envio rápido", price_cents: 990, min_days: 1, max_days: 2, days_type: "business" as const },
  ];
  it("uses the configured default, preserves a valid customer choice and supports no preselection", () => {
    const settings = { options, default_id: "express" };
    const list = shippingOptions(new Date(2026, 10, 20), settings);
    expect(initialShippingId(settings)).toBe("express");
    expect(selectedShippingOption(list, settings, "gratis")).toMatchObject({ id: "gratis", price: 0 });
    expect(selectedShippingOption(list, settings, "removed")).toMatchObject({ id: "express", price: 9.9 });
    expect(list[1]).toMatchObject({ description: "Envio rápido", deadline: "Entre 1 e 2 dias úteis", eta: "Chegará entre 23 e 24 de novembro" });
    expect(initialShippingId({ options, default_id: null })).toBe("");
    expect(selectedShippingOption(list, { options, default_id: null }, "")).toBeNull();
    expect(selectedShippingOption(list, { options, default_id: null }, "express")?.price).toBe(9.9);
  });
  it("validates every method and its default without an arbitrary method count limit", () => {
    const many = Array.from({ length: 150 }, (_, i) => ({ ...options[0]!, id: `method-${i}` }));
    expect(storeShippingSchema.parse({ options: many, default_id: "method-149" }).options).toHaveLength(150);
    for (const settings of [
      { options: [] }, { options: [options[0], options[0]] },
      { options, default_id: "foreign-store-method" },
      { options: [{ ...options[0], price_cents: -1 }] },
      { options: [{ ...options[0], min_days: 9, max_days: 2 }] },
    ]) {
      expect(storeShippingSchema.safeParse(settings).success).toBe(false);
      expect(shippingOptions(undefined, settings as never)).toEqual([]);
    }
  });
  it("retains the free legacy option until the merchant publishes settings", () => {
    expect(shippingOptions(new Date(2026, 10, 19))).toEqual([
      {
        id: "gratis",
        label: "Frete Expresso",
        price: 0,
        eta: "Chegará entre 26 de novembro e 1 de dezembro",
      },
    ]);
  });

  it("uses the store price and calendar-day range across month and year boundaries", () => {
    const settings = { name: "Entrega rápida", price_cents: 1990, min_days: 3, max_days: 5 };
    expect(shippingOptions(new Date(2026, 11, 29), settings)).toEqual([
      { id: "gratis", label: "Entrega rápida", price: 19.9, eta: "Chegará entre 1 e 3 de janeiro" },
    ]);
    const range = getEstimatedDeliveryRange(new Date(2026, 1, 27), settings);
    expect(range.compact).toBe("2 e 4 de março");
    expect(resolveShipping({ ...settings, price_cents: 0 }).currentPrice).toBe(0);
  });

  it.each([
    { price_cents: -1 },
    { price_cents: 1.5 },
    { price_cents: Number.NaN },
    { min_days: 10, max_days: 5 },
    { max_days: 366 },
    { name: "" },
  ])("rejects invalid published settings: %j", (settings) => {
    expect(storeShippingSchema.safeParse(settings).success).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { comparePriceError, comparePriceField, resolveComparePrice } from "./compare-price";

describe("preço de comparação opcional", () => {
  it("campo vazio (0) salva sem desconto usando o preço atual", () => {
    expect(resolveComparePrice(79, 0)).toBe(79);
    expect(comparePriceError(79, 0)).toBeNull();
  });
  it("campo ausente/nulo também salva sem desconto", () => {
    expect(resolveComparePrice(79, null)).toBe(79);
    expect(resolveComparePrice(79, undefined)).toBe(79);
  });
  it("preço de comparação maior mantém o desconto", () => {
    expect(resolveComparePrice(79, 120)).toBe(120);
    expect(comparePriceError(79, 120)).toBeNull();
  });
  it("preço de comparação preenchido menor que o atual é recusado", () => {
    expect(comparePriceError(79, 50)).not.toBeNull();
  });
  it("produto sem desconto abre com o campo vazio", () => {
    expect(comparePriceField(79, 79, String)).toBe("");
    expect(comparePriceField(79, 120, String)).toBe("120");
  });
});

import { describe, expect, it } from "vitest";
import { isolateUtmifyLeads, migrateUtmifyLeads, pixelFromStack, scopedLeadKey } from "./utm-tracking";

const extra = "6b0152d5641c426abf11ad19";

describe("isolamento do lead por pixel UTMify", () => {
  it("reconhece a cópia do pixel adicional pelo endereço do script", () => {
    expect(pixelFromStack(`at x (https://cdn.utmify.com.br/scripts/pixel/pixel.js?px=${extra}:1:200)`, [extra])).toBe(extra);
  });
  it("cópia principal não é confundida com a adicional", () => {
    expect(pixelFromStack("at x (https://cdn.utmify.com.br/scripts/pixel/pixel.js?px=6b0150ba0324981f4f7b8727:1:9)", [extra])).toBeNull();
  });
  it("pixel adicional usa chave própria e o principal mantém 'lead'", () => {
    expect(scopedLeadKey("lead", extra)).toBe(`lead:px:${extra}`);
    expect(scopedLeadKey("lead", null)).toBe("lead");
  });
  it("outras chaves da loja não são alteradas", () => {
    expect(scopedLeadKey("utm:tracking", extra)).toBe("utm:tracking");
  });
  it("não aceita um ID parcial ou um endereço estranho", () => {
    expect(pixelFromStack(`at x (https://cdn.utmify.com.br/scripts/pixel/pixel.js?px=${extra}000:1:9)`, [extra])).toBeNull();
    expect(pixelFromStack(`at x (https://outro.example/pixel.js?px=${extra}:1:9)`, [extra])).toBeNull();
    expect(pixelFromStack(undefined, [extra])).toBeNull();
  });
  it("leituras, gravações e remoções adicionais não alteram o lead principal nem sessionStorage", async () => {
    const primary = "6b0150ba0324981f4f7b8727";
    const original = { get: Storage.prototype.getItem, set: Storage.prototype.setItem, remove: Storage.prototype.removeItem };
    const descriptor = Object.getOwnPropertyDescriptor(window, "pixelId");
    const w = window as unknown as { pixelId?: string };
    const principal = JSON.stringify({ pixelId: primary, _id: "principal" });
    localStorage.setItem("lead", principal);
    try {
      isolateUtmifyLeads([extra], [primary, extra]);
      w.pixelId = extra;
      const run = (id: string, body: string) => new Function(`${body}\n//# sourceURL=https://cdn.utmify.com.br/scripts/pixel/pixel.js?px=${id}`)();
      expect(run(primary, "return window.pixelId")).toBe(primary);
      expect(run(extra, "return window.pixelId")).toBe(extra);
      run(extra, 'localStorage.setItem("lead", "adicional"); sessionStorage.setItem("lead", "sessão"); localStorage.setItem("utm:tracking", "origem");');
      expect(localStorage.getItem("lead")).toBe(principal);
      expect(localStorage.getItem(`lead:px:${extra}`)).toBe("adicional");
      expect(run(extra, 'return localStorage.getItem("lead")')).toBe("adicional");
      expect(localStorage.getItem("utm:tracking")).toBe("origem");
      expect(sessionStorage.getItem("lead")).toBe("sessão");
      expect(await run(primary, "return Promise.resolve().then(() => window.pixelId)")).toBe(primary);
      const reader = new Function(`return localStorage.getItem("lead");\n//# sourceURL=https://cdn.utmify.com.br/scripts/pixel/pixel.js?px=${primary}`);
      (window as any).__primaryLeadReader = reader;
      expect(run(extra, "return window.__primaryLeadReader()")).toBe(principal);
      delete (window as any).__primaryLeadReader;
      run(extra, 'localStorage.removeItem("lead")');
      expect(localStorage.getItem(`lead:px:${extra}`)).toBeNull();
      expect(localStorage.getItem("lead")).toBe(principal);
    } finally {
      Storage.prototype.getItem = original.get;
      Storage.prototype.setItem = original.set;
      Storage.prototype.removeItem = original.remove;
      if (descriptor) Object.defineProperty(window, "pixelId", descriptor);
      else delete w.pixelId;
      localStorage.clear(); sessionStorage.clear();
    }
  });
});

describe("visitantes que guardaram o lead da dashboard errada", () => {
  const primary = "6b0150ba0324981f4f7b8727";
  const lead = (pixelId: string, _id: string) => JSON.stringify({ pixelId, _id });
  beforeEach(() => localStorage.clear());
  it("move o lead Gold legado e libera a criação do visitante principal", () => {
    const gold = lead(extra, "visitante-gold");
    localStorage.setItem("lead", gold);
    localStorage.setItem("utm:tracking", "origem-preservada");
    localStorage.setItem("loja:checkout", "carrinho-preservado");
    migrateUtmifyLeads(localStorage, primary, [extra]);
    expect(localStorage.getItem("lead")).toBeNull();
    expect(localStorage.getItem(scopedLeadKey("lead", extra))).toBe(gold);
    expect(localStorage.getItem("utm:tracking")).toBe("origem-preservada");
    expect(localStorage.getItem("loja:checkout")).toBe("carrinho-preservado");
  });
  it("preserva as identidades corretas e a identidade adicional mais recente", () => {
    const gold = lead(extra, "gold-correto"), oldGold = lead(extra, "gold-legado");
    localStorage.setItem("lead", oldGold);
    localStorage.setItem(scopedLeadKey("lead", extra), gold);
    migrateUtmifyLeads(localStorage, primary, [extra]);
    expect(localStorage.getItem(scopedLeadKey("lead", extra))).toBe(gold);
    const main = lead(primary, "principal-correto");
    localStorage.setItem("lead", main);
    migrateUtmifyLeads(localStorage, primary, [extra]);
    expect(localStorage.getItem("lead")).toBe(main);
    expect(localStorage.getItem(scopedLeadKey("lead", extra))).toBe(gold);
  });
  it("recupera as duas identidades quando as chaves foram trocadas", () => {
    const main = lead(primary, "principal"), gold = lead(extra, "gold");
    localStorage.setItem("lead", gold);
    localStorage.setItem(scopedLeadKey("lead", extra), main);
    migrateUtmifyLeads(localStorage, primary, [extra]);
    expect(localStorage.getItem("lead")).toBe(main);
    expect(localStorage.getItem(scopedLeadKey("lead", extra))).toBe(gold);
  });
  it("recupera a identidade ao trocar qual dashboard é principal", () => {
    const main = lead(primary, "principal"), gold = lead(extra, "gold");
    localStorage.setItem("lead", main);
    localStorage.setItem(scopedLeadKey("lead", extra), gold);
    migrateUtmifyLeads(localStorage, extra, [primary]);
    expect(localStorage.getItem("lead")).toBe(gold);
    expect(localStorage.getItem(scopedLeadKey("lead", primary))).toBe(main);
  });
  it("descarta apenas as chaves inválidas do SDK sem quebrar o site", () => {
    localStorage.setItem("lead", "{json inválido");
    localStorage.setItem(scopedLeadKey("lead", extra), "null");
    migrateUtmifyLeads(localStorage, primary, [extra]);
    expect(localStorage.getItem("lead")).toBeNull();
    expect(localStorage.getItem(scopedLeadKey("lead", extra))).toBeNull();
    expect(() => migrateUtmifyLeads({ getItem: () => { throw new Error("Bloqueado"); } } as any, primary, [extra])).not.toThrow();
  });
});

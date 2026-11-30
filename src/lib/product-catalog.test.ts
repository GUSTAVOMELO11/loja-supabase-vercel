import { describe, expect, it } from "vitest";
import { blocksToHtml, catalogStatus, statusToActive, visibleBadges } from "@/lib/product-catalog";

describe("catalogStatus", () => {
  it("usa o status salvo no catálogo quando existe", () => {
    expect(catalogStatus({ active: true, catalog: { status: "archived" } })).toBe("archived");
    expect(catalogStatus({ active: false, catalog: { status: "active" } })).toBe("active");
  });
  it("deriva do campo active em produtos antigos sem catálogo", () => {
    expect(catalogStatus({ active: true })).toBe("active");
    expect(catalogStatus({ active: false })).toBe("draft");
    expect(catalogStatus({ active: true, catalog: {} })).toBe("active");
  });
});

describe("statusToActive", () => {
  it("só o status ativo deixa o produto visível na loja", () => {
    expect(statusToActive("active")).toBe(true);
    expect(statusToActive("draft")).toBe(false);
    expect(statusToActive("archived")).toBe(false);
  });
});

describe("visibleBadges", () => {
  it("retorna só badges visíveis e com texto", () => {
    const badges = visibleBadges({
      badges: [
        { text: "Envio nacional", color: "#16a34a", icon: "truck", visible: true },
        { text: "", color: "#000", icon: "star", visible: true },
        { text: "Novidade", color: "#000", icon: "sparkles", visible: false },
      ],
    });
    expect(badges).toHaveLength(1);
    expect(badges[0]!.text).toBe("Envio nacional");
  });
  it("sem catálogo retorna lista vazia", () => {
    expect(visibleBadges(null)).toEqual([]);
    expect(visibleBadges(undefined)).toEqual([]);
  });
});

describe("blocksToHtml", () => {
  it("converte blocos em HTML equivalente", () => {
    const html = blocksToHtml([
      { type: "heading", text: "Título" },
      { type: "paragraph", text: "Texto com **destaque**" },
      { type: "list", items: ["um", "dois"] },
      { type: "image", url: "https://x.com/a.png", alt: "foto" },
    ]);
    expect(html).toContain("<h2>Título</h2>");
    expect(html).toContain("<strong>destaque</strong>");
    expect(html).toContain("<li>um</li>");
    expect(html).toContain('<img src="https://x.com/a.png" alt="foto">');
  });
  it("escapa HTML digitado pelo usuário", () => {
    expect(blocksToHtml([{ type: "paragraph", text: "<script>x</script>" }])).toBe("<p>&lt;script&gt;x&lt;/script&gt;</p>");
  });
});

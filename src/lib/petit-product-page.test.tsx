import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProductDetails } from "@/components/sn/ProductDetails";
import { ProductCustomSections } from "@/components/sn/ProductCustomSections";
import {
  MAX_SECTIONS,
  productCustomPageSchema,
  sectionsAt,
  type CustomSection,
  type ProductCustomPage,
} from "./product-custom-page";
import { LLP20_TARGET, resolveLlp20ProductPage } from "./llp20-product-page";
import {
  PETIT_TARGET,
  PETIT_STARTER_ID,
  preparePetitEditorPage,
  resolvePetitProductPage,
} from "./petit-product-page";
import {
  prepareProductDetailsStarter,
  resolveProductDetailsStarter,
} from "./product-details-starters";

const product = {
  id: PETIT_TARGET.productId,
  slug: PETIT_TARGET.slug,
  media: [
    { type: "image" as const, url: "/foto-real-1.webp" },
    { type: "video" as const, url: "/filme.mp4" },
    { type: "image" as const, url: "/foto-real-2.webp" },
  ],
};
const legacy: ProductCustomPage = {
  mode: "custom",
  bg: "#ffffff",
  block_gap: 6,
  sections: [
    {
      id: "29981495-80c0-4e32-b40b-bb51f5bf7165",
      type: "benefits",
      anchor: "description_start",
      items: [{ id: "beneficio", title: "Meu benefício", text: "Texto cadastrado" }],
    },
    {
      id: "de3e3061-141f-47e6-89e3-f6f1f70691ec",
      type: "videos",
      anchor: "description_start",
      controls: false,
      autoplay: false,
      hidden: true,
      items: [{ id: "video", url: "/video-do-lojista.mp4" }],
    },
    {
      id: "712857b6-83fa-474f-b6d8-e78c5d15e9af",
      type: "gallery",
      anchor: "description_start",
      items: [{ id: "foto", url: "/foto-cadastrada.webp" }],
    },
    { id: "assistencia", type: "service_locator", anchor: "description_start", hidden: true },
    {
      id: "avaliacoes-cadastradas-ativas",
      type: "reviews",
      anchor: "description_start",
      reviews_look: { customer_badge: true, customer_badge_text: "Cliente satisfeito" },
      items: [
        {
          id: "review",
          name: "Ana",
          text: "Avaliação cadastrada",
          rating: 4,
          purchase_verified: false,
        },
      ],
    },
    {
      id: "52b1f4a7-d38f-42b6-8f10-53104aa1c059",
      type: "faq",
      anchor: "description_start",
      items: [{ id: "pergunta", title: "Minha pergunta?", text: "Minha resposta" }],
    },
  ],
};
const pages = { [product.id]: legacy };
const resolve = () => resolveProductDetailsStarter(pages, PETIT_TARGET.storeId, product)!;

describe("landing da Petit dentro da descrição", () => {
  it("targets the exact store, product and slug without changing catalog data or other pages", () => {
    const before = JSON.stringify({ product, pages });
    const page = resolve();
    expect(page.starter_id).toBe(PETIT_STARTER_ID);
    for (const [storeId, nextProduct] of [
      ["outra-loja", product],
      [PETIT_TARGET.storeId, { ...product, slug: "outro-slug" }],
    ] as const) {
      expect(resolveProductDetailsStarter(pages, storeId, nextProduct)).toBe(legacy);
      expect(prepareProductDetailsStarter(pages, storeId, nextProduct)).toBeNull();
    }
    expect(
      resolveProductDetailsStarter(undefined, PETIT_TARGET.storeId, {
        ...product,
        id: "outro-produto",
      }),
    ).toBeNull();
    expect(JSON.stringify({ product, pages })).toBe(before);
    expect(page.bg).toBe(legacy.bg);
    expect(page.block_gap).toBe(legacy.block_gap);
  });

  it("retains original content, video settings, visibility, review badges and relative order", () => {
    const result = resolve();
    const ids = new Set(legacy.sections.map((s) => s.id));
    const retained = result.sections.filter((s) => ids.has(s.id));
    expect(retained.map((s) => s.id)).toEqual(legacy.sections.map((s) => s.id));
    retained.forEach((section, index) => {
      const original = legacy.sections[index]!;
      for (const key of ["items", "hidden", "autoplay", "controls", "reviews_look"] as const)
        expect(section[key]).toBe(original[key]);
    });
    expect(result.sections.find((s) => s.id === "assistencia")).toBe(legacy.sections[3]);
    expect(result.sections.find((s) => s.type === "reviews")?.items?.[0]?.purchase_verified).toBe(
      false,
    );
  });

  it("renders additions inside details above the original description with no new purchase controls", () => {
    const page = resolve();
    const additions = page.sections.filter((s) => s.id.startsWith("petit-"));
    expect(additions).toHaveLength(6);
    expect(additions.every((s) => s.anchor === "description_start")).toBe(true);
    for (const anchor of [
      "after_purchase",
      "after_info",
      "before_description",
      "after_description",
      "before_reviews",
    ] as const)
      expect(sectionsAt(page, anchor)).toEqual([]);
    const html = renderToStaticMarkup(<ProductCustomSections sections={additions} />);
    expect(html).not.toContain("<button");
    expect(html).not.toMatch(
      /Comprar agora|Adicionar ao carrinho|R\$|bivolt|economia de|garantia de/i,
    );
    expect(html).toContain("1,2 kg");
    expect(html).toContain("5 opções");
    expect(html).toContain("/foto-real-1.webp");
    expect(html).toContain("/foto-real-2.webp");
    expect(html).not.toContain("/filme.mp4");
    const preview = renderToStaticMarkup(<ProductCustomSections sections={additions} preview />);
    expect(preview).not.toContain("Adicione uma imagem");
    const details = renderToStaticMarkup(
      <ProductDetails
        product={
          {
            catalog: { description_html: "<p>Descrição original preservada</p>" },
            description: [],
          } as never
        }
        sections={sectionsAt(page, "description_start")}
        area={page}
      />,
    );
    expect(details).toContain("data-product-details");
    expect(details.indexOf("Pequenas lavagens.")).toBeLessThan(
      details.indexOf("Descrição original preservada"),
    );
    expect(details).toContain("Minha pergunta?");
    expect(details).toContain("Minha resposta");
  });

  it("imports the same content into the draft and preserves later edits and deletions through validation", () => {
    const prepared = prepareProductDetailsStarter(pages, PETIT_TARGET.storeId, product)!;
    expect(prepared).toEqual(resolve());
    expect(productCustomPageSchema.parse(prepared)).toEqual(prepared);
    const edited = {
      ...prepared,
      sections: prepared.sections
        .filter((s) => s.id !== "petit-rotina")
        .map((s) => (s.id === "petit-apresentacao" ? { ...s, title: "Título que eu escolhi" } : s)),
    };
    const saved = productCustomPageSchema.parse(edited);
    expect(
      prepareProductDetailsStarter({ [product.id]: saved }, PETIT_TARGET.storeId, product),
    ).toBeNull();
    expect(
      resolveProductDetailsStarter({ [product.id]: saved }, PETIT_TARGET.storeId, product),
    ).toBe(saved);
    expect(saved.sections.some((s) => s.id === "petit-rotina")).toBe(false);
    expect(saved.sections[0]?.title).toBe("Título que eu escolhi");
  });

  it("respects disabled, empty, imported and manually edited pages", () => {
    for (const saved of [
      { mode: "default" as const, sections: legacy.sections },
      { mode: "custom" as const, sections: [] },
      { mode: "default" as const, sections: [] },
      { ...legacy, starter_id: "outro-conteudo-aprovado" },
      {
        ...legacy,
        sections: [
          {
            id: "petit-rotina",
            type: "highlight" as const,
            anchor: "description_start" as const,
            title: "Edição anterior",
          },
        ],
      },
      { ...legacy, starter_id: PETIT_STARTER_ID, sections: [] },
    ]) {
      expect(
        preparePetitEditorPage({ [product.id]: saved }, PETIT_TARGET.storeId, product),
      ).toBeNull();
      expect(resolvePetitProductPage({ [product.id]: saved }, PETIT_TARGET.storeId, product)).toBe(
        saved,
      );
    }
  });

  it("never discards content to fit the section limit or fabricates unregistered images", () => {
    const sections: CustomSection[] = Array.from({ length: MAX_SECTIONS - 5 }, (_, index) => ({
      ...legacy.sections[0]!,
      id: `minha-secao-${index}`,
    }));
    const saved = { ...legacy, sections };
    expect(
      preparePetitEditorPage({ [product.id]: saved }, PETIT_TARGET.storeId, product),
    ).toBeNull();
    expect(resolvePetitProductPage({ [product.id]: saved }, PETIT_TARGET.storeId, product)).toBe(
      saved,
    );
    expect(
      preparePetitEditorPage(
        { [product.id]: { ...saved, sections: sections.slice(1) } },
        PETIT_TARGET.storeId,
        product,
      )?.sections,
    ).toHaveLength(MAX_SECTIONS);
    const noImages = resolvePetitProductPage(undefined, PETIT_TARGET.storeId, {
      ...product,
      media: [],
    })!;
    expect(noImages.sections.filter((s) => s.image)).toHaveLength(0);
    expect(productCustomPageSchema.safeParse(noImages).success).toBe(true);
  });

  it("keeps the existing LLP starter behavior separate", () => {
    const llp = { ...product, id: LLP20_TARGET.productId, slug: LLP20_TARGET.slug };
    expect(resolveProductDetailsStarter(undefined, LLP20_TARGET.storeId, llp)).toEqual(
      resolveLlp20ProductPage(undefined, LLP20_TARGET.storeId, llp),
    );
    expect(prepareProductDetailsStarter(undefined, LLP20_TARGET.storeId, llp)?.starter_id).not.toBe(
      PETIT_STARTER_ID,
    );
  });
});

import type { Product } from "./product-types";
import { stableMediaUrl } from "./media-url";
import { removeRetiredProductPage } from "./product-retired-sections";
import {
  MAX_SECTIONS,
  type CustomSection,
  type CustomStyle,
  type ProductCustomPage,
  type ProductPages,
} from "./product-custom-page";

/** Entrega aprovada só para a descrição deste cadastro, sem alterar a compra da loja. */
export const PETIT_TARGET = {
  storeId: "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8",
  productId: "ed92e59e-5e48-439f-b366-3a580cab81d1",
  slug: "mini-maquina-de-lavar-roupas-praxis-petit-1-2-kg-5-programas",
} as const;
export const PETIT_STARTER_ID = "praxis-petit-landing-v1";
type PageProduct = Pick<Product, "id" | "slug" | "media">;

export function isPetitLandingProduct(storeId: string, product: PageProduct): boolean {
  return (
    storeId === PETIT_TARGET.storeId &&
    product.id === PETIT_TARGET.productId &&
    product.slug === PETIT_TARGET.slug
  );
}

const COLORS = {
  red: "#e32636",
  ink: "#202024",
  text: "#58616c",
  soft: "#fff5f6",
  border: "#f3dde0",
};
const STYLE: Partial<CustomStyle> = {
  font: "outfit",
  font_size_mode: "custom",
  title_size: 24,
  text_size: 14,
  title_color: COLORS.ink,
  text_color: COLORS.text,
  accent_color: COLORS.red,
  bg: "",
  align: "left",
  radius: 20,
  block_radius: 24,
  padding: 20,
  spacing_top: 8,
  spacing_bottom: 16,
  max_width: 1040,
  border_width: 0,
};

function content(product: PageProduct) {
  const images = product.media
    .filter((m) => m.type === "image" && m.url)
    .map((m) => stableMediaUrl(m.url));
  const section = (
    id: string,
    type: CustomSection["type"],
    data: Partial<CustomSection>,
    style: Partial<CustomStyle> = {},
  ): CustomSection => ({
    id: `petit-${id}`,
    type,
    anchor: "description_start",
    ...data,
    style: { ...STYLE, ...style },
  });
  return {
    intro: section(
      "apresentacao",
      "highlight",
      {
        eyebrow: "Praxis Petit",
        title: "Pequenas lavagens.",
        title_highlight: "Mais praticidade.",
        text: "A Praxis Petit reúne capacidade de 1,2 kg e cinco programas em um formato compacto, pensado para cuidar de pequenas quantidades de roupas no dia a dia.",
        layout: "text_top",
        heading_gap: 16,
      },
      { bg: COLORS.soft, align: "center", title_size: 26, padding: 24 },
    ),
    routine: section("rotina", "image_text", {
      eyebrow: "Para o seu dia a dia",
      title: "Pequenas peças também",
      title_highlight: "merecem atenção.",
      text: "Aquela peça que você quer usar de novo. As roupas pequenas que pedem uma lavagem separada. A Petit ajuda a organizar esses cuidados sem esperar acumular uma grande quantidade de roupas.\n\nUma ajuda prática para os cuidados que fazem parte da sua rotina.",
      image: images[0] ?? "",
      layout: "left",
      ratio: "auto",
      heading_gap: 16,
    }),
    compact: section(
      "compacta",
      "image_text",
      {
        eyebrow: "Praticidade em cada detalhe",
        title: "Compacta no espaço.",
        title_highlight: "Presente na rotina.",
        text: "Na área de serviço, cada espaço conta. O formato compacto da Petit ajuda a organizar um cantinho para as pequenas lavagens e ter esse cuidado por perto no dia a dia.",
        image: images[2] ?? images[1] ?? images[0] ?? "",
        layout: "right",
        ratio: "auto",
        heading_gap: 16,
      },
      { bg: COLORS.soft },
    ),
    steps: section(
      "cuidados",
      "steps",
      {
        eyebrow: "Antes de começar",
        title: "Cuidados simples.",
        title_highlight: "Uma rotina mais prática.",
        layout: "grid",
        columns: 3,
        gap: 14,
        step_label: "Cuidado",
        item_title_size: 17,
        card_bg: "#ffffff",
        card_border: COLORS.border,
        items: [
          {
            id: "petit-separar",
            title: "Separe as peças",
            text: "Organize pequenas quantidades por cor e tipo de tecido, respeitando a capacidade da máquina.",
          },
          {
            id: "petit-escolher",
            title: "Escolha o programa",
            text: "Confira os cinco programas e siga o manual para selecionar a opção adequada à lavagem.",
          },
          {
            id: "petit-cuidar",
            title: "Confira as orientações",
            text: "Respeite as etiquetas das roupas e as instruções de uso e conservação do fabricante.",
          },
        ],
      },
      { bg: COLORS.soft },
    ),
    facts: section("caracteristicas", "value_cards", {
      eyebrow: "Conheça a Petit",
      title: "Na medida das",
      title_highlight: "pequenas lavagens.",
      layout: "grid",
      columns: 2,
      gap: 14,
      value_size: 30,
      card_bg: "#ffffff",
      card_border: COLORS.border,
      items: [
        {
          id: "petit-capacidade",
          kicker: "Capacidade",
          title: "1,2 kg",
          text: "Para pequenas quantidades de roupas secas, respeitando as orientações do fabricante.",
        },
        {
          id: "petit-programas",
          kicker: "Programas",
          title: "5 opções",
          text: "Escolha de acordo com as peças e os cuidados indicados para cada lavagem.",
        },
      ],
    }),
    closing: section(
      "fechamento",
      "highlight",
      {
        title: "Mais praticidade para",
        title_highlight: "os cuidados de todos os dias.",
        text: "Uma solução complementar para as pequenas lavagens: conheça os detalhes, confira as orientações de uso e veja como a Praxis Petit pode fazer parte da sua rotina.",
        layout: "text_top",
        heading_gap: 16,
      },
      { bg: COLORS.soft, align: "center", padding: 24 },
    ),
  };
}

/** Só harmoniza os blocos da descrição já cadastrados; dados, selos e busca permanecem seus. */
function restyleExisting(section: CustomSection): CustomSection {
  const ids = new Set([
    "29981495-80c0-4e32-b40b-bb51f5bf7165",
    "de3e3061-141f-47e6-89e3-f6f1f70691ec",
    "712857b6-83fa-474f-b6d8-e78c5d15e9af",
    "4ca547a0-6e1a-4af8-8102-57ff3e27d611",
    "52b1f4a7-d38f-42b6-8f10-53104aa1c059",
  ]);
  if (!ids.has(section.id)) return section;
  const next: CustomSection = {
    ...section,
    style: {
      ...section.style,
      ...STYLE,
      bg: section.type === "videos" || section.type === "reviews" ? COLORS.soft : "",
    },
  };
  if (section.type === "videos") next.style = { ...next.style, max_width: 480, align: "center" };
  if (section.type === "benefits") {
    next.grid_cards = {
      ...section.grid_cards,
      bg: "#ffffff",
      border_color: COLORS.border,
      border_width: 1,
      radius: 18,
      icon_bg: COLORS.soft,
      icon_color: COLORS.red,
      title_color: COLORS.ink,
      title_weight: 600,
      text_color: COLORS.text,
    };
    next.icon_bg = COLORS.soft;
  }
  // Não altera controles, mídia, selo, nome, prova de compra ou texto das avaliações.
  return next;
}

/** Importa no rascunho real uma vez; não grava HTML nem publica ao abrir o editor. */
export function preparePetitEditorPage(
  pages: ProductPages | undefined | null,
  storeId: string,
  product: PageProduct,
): ProductCustomPage | null {
  if (!isPetitLandingProduct(storeId, product)) return null;
  const original = pages?.[product.id];
  const saved = original ? removeRetiredProductPage(original, storeId, product.id) : original;
  if (pages && Object.hasOwn(pages, product.id) && !saved) return null;
  if (
    saved &&
    (saved.starter_id ||
      saved.mode !== "custom" ||
      !saved.sections.length ||
      saved.sections.some((s) => s.id.startsWith("petit-")))
  )
    return saved !== original ? saved ?? null : null;
  const blocks = content(product);
  const extra = [
    blocks.intro,
    blocks.routine,
    blocks.compact,
    blocks.steps,
    blocks.facts,
    blocks.closing,
  ];
  if ((saved?.sections.length ?? 0) + extra.length > MAX_SECTIONS) return null;
  const after = new Map<CustomSection["type"], CustomSection[]>([
    ["benefits", [blocks.routine]],
    ["videos", [blocks.compact]],
    ["gallery", [blocks.steps, blocks.facts]],
  ]);
  const sections = [blocks.intro];
  for (const original of saved?.sections ?? []) {
    sections.push(restyleExisting(original));
    const added = after.get(original.type);
    if (added) {
      sections.push(...added);
      after.delete(original.type);
    }
  }
  for (const remaining of after.values()) sections.push(...remaining);
  sections.push(blocks.closing);
  return { ...saved, mode: "custom", starter_id: PETIT_STARTER_ID, sections };
}

/** Mesma descrição na loja e no campo central do editor, com prioridade às edições já salvas. */
export function resolvePetitProductPage(
  pages: ProductPages | undefined | null,
  storeId: string,
  product: PageProduct,
): ProductCustomPage | null {
  if (!isPetitLandingProduct(storeId, product)) return pages?.[product.id] ?? null;
  return preparePetitEditorPage(pages, storeId, product) ?? pages?.[product.id] ?? null;
}

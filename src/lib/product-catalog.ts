import { z } from "zod";
/** Configurações comerciais do catálogo (coluna products.catalog). Tudo opcional: produtos antigos continuam válidos. */

export type CatalogStatus = "active" | "draft" | "archived";

export const productBadgeSchema = z.object({
  text: z.string().trim().max(40), color: z.string().trim().max(20),
  bg: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
  icon: z.string().trim().max(30), visible: z.boolean(),
});
export type ProductBadge = z.infer<typeof productBadgeSchema>;

export type ProductVideoSettings = {
  url: string | null;
  enabled: boolean;
  autoplay: boolean;
  loop: boolean;
  expand: boolean;
};

export type SizeChart = { id: string; name: string; content: string };

export type ProductCatalog = {
  status?: CatalogStatus;
  tags?: string[];
  product_type?: string;
  vendor?: string;
  collections?: string[];
  badges?: ProductBadge[];
  seo_title?: string;
  seo_description?: string;
  invoice_description?: string | null;
  custom_field?: { enabled: boolean; label?: string };
  buyer_image?: { enabled: boolean; label?: string };
  size_chart?: string | null;
  size_charts?: SizeChart[];
  stock_tracked?: boolean;
  shipping_tech?: { enabled: boolean; weight?: string; height?: string; width?: string; length?: string };
  product_video?: ProductVideoSettings;
  channels?: { facebook?: boolean; google?: boolean };
  description_html?: string | null;
};

export const DEFAULT_PRODUCT_VIDEO: ProductVideoSettings = { url: null, enabled: true, autoplay: true, loop: true, expand: true };

export const BADGE_ICONS = ["truck", "star", "sparkles", "shield", "zap", "tag", "flag", "heart", "gift", "crown"] as const;

/** Status efetivo: o que está salvo no catálogo; sem catálogo, deriva do campo active (produtos antigos). */
export function catalogStatus(p: { active: boolean; catalog?: ProductCatalog | null }): CatalogStatus {
  const s = p.catalog?.status;
  if (s === "active" || s === "draft" || s === "archived") return s;
  return p.active ? "active" : "draft";
}

export const STATUS_LABEL: Record<CatalogStatus, string> = { active: "Ativo", draft: "Rascunho", archived: "Arquivado" };

/** O produto só aparece na loja quando o status é "active". */
export function statusToActive(status: CatalogStatus): boolean {
  return status === "active";
}

/** Badges visíveis com texto, na ordem salva — prontos para a página pública. */
export function visibleBadges(catalog: ProductCatalog | null | undefined): ProductBadge[] {
  return (catalog?.badges ?? []).filter((b) => b.visible && b.text.trim());
}

const escHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const withBold = (s: string) => escHtml(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

/** Converte a descrição antiga em blocos para o HTML do novo editor rico (usado uma vez, na primeira edição). */
export function blocksToHtml(blocks: import("./product-types").DescriptionBlock[]): string {
  return blocks
    .map((b) => {
      switch (b.type) {
        case "heading":
          return `<h2>${withBold(b.text)}</h2>`;
        case "subheading":
          return `<h3>${withBold(b.text)}</h3>`;
        case "paragraph":
          return `<p>${withBold(b.text)}</p>`;
        case "list":
          return `<ul>${b.items.map((i) => `<li>${withBold(i)}</li>`).join("")}</ul>`;
        case "image":
          return b.url ? `<figure><img src="${escHtml(b.url)}" alt="${escHtml(b.alt ?? "")}">${b.caption ? `<figcaption>${escHtml(b.caption)}</figcaption>` : ""}</figure>` : "";
        case "video":
          return b.url ? `<video src="${escHtml(b.url)}"${b.poster ? ` poster="${escHtml(b.poster)}"` : ""} controls playsinline></video>` : "";
        case "spacer":
          return "<br>";
      }
    })
    .join("\n");
}

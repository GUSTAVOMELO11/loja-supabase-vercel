import { ProductBadgeChip, ProductBadges, PRODUCT_BADGE_ICON_LABELS } from "@/components/sn/ProductBadges";
import { GalleryBadgeFields } from "@/components/admin/GalleryBadgeProperties";
import { GalleryBadge } from "@/components/sn/GalleryBadge";
import { resolveGalleryBadge } from "@/lib/gallery-badge";
import { HexColorInput } from '@/components/admin/HexColorInput';
import * as React from "react";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Crown,
  ExternalLink,
  Eye,
  Flag,
  Gift,
  Heart,
  ImagePlus,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Truck,
  Video,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";

import { brl, moneyInput } from "@/lib/format";
import { comparePriceField } from "@/lib/compare-price";
import {
  createMediaUpload,
  deleteProduct,
  finalizeMediaUpload,
  getAdminProduct,
  saveProductDetails,
  uploadProductImage,
} from "@/lib/admin.functions";
import { IMAGE_ACCEPT, VIDEO_ACCEPT, uploadMedia } from "@/lib/media-upload";
import { allComboKeys, discountPercent, savings, type CreatorVideo, type DescriptionBlock, type Media, type VariantCombo, type VariantGroup } from "@/lib/product-types";
import { blocksToHtml, catalogStatus, DEFAULT_PRODUCT_VIDEO, STATUS_LABEL, type CatalogStatus, type ProductBadge, type ProductCatalog } from "@/lib/product-catalog";
import { VariantsEditor } from "@/components/admin/VariantsEditor";
import { ProductReviewsEditor } from "./ProductReviewsEditor";
import { ProductReviewSummaryFields } from "./ProductReviewSummaryFields";
import { shownReviewSummary } from "@/lib/product-reviews";
import { ProductAdvancedSections } from "@/components/admin/ProductAdvancedSections";
import { DescriptionEditor } from "./DescriptionBlockEditor";
import type { Detail } from "./product-editor-types";
import { DragCard, DragHandle, Field, Group, Order, fileToBase64, inputCls, move, moveTo, num } from "@/components/admin/product-form-shared";
import { ProductDetailsEditor } from "@/components/admin/catalog/ProductDetailsEditor";
import { normalizeProductDetailsPage, setProductPage, type ProductCustomPage } from "@/lib/product-custom-page";
import { resolveProductDetailsStarter } from "@/lib/product-details-starters";
import type { CollectionChoice } from "@/components/admin/catalog/CatalogManager";
import { StreamVideo, pandaThumb } from "@/components/product/StreamVideo";
import { ProductCustomPagePanel, type CustomPageBridge } from "@/components/admin/catalog/ProductCustomPagePanel";
import { ProductPageDraftActions } from "@/components/admin/catalog/ProductPageDraftActions";
import { EditorSwitch } from "@/components/admin/catalog/EditorSwitch";

/** Botão padrão desta tela: mesma altura, borda e estados de hover/clique (não altera o estilo compartilhado de outros painéis). */
const btnCls =
  "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-card px-3.5 text-[12.5px] font-bold transition-colors hover:bg-surface active:bg-surface-strong disabled:cursor-not-allowed disabled:opacity-50";

function UploadBtn({ label, accept, onFile }: { label: string; accept: string; onFile: (file: File) => unknown }) {
  return (
    <label className={`${btnCls} cursor-pointer`}>
      <ImagePlus size={14} /> {label}
      <input type="file" hidden accept={accept} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void onFile(f); }} />
    </label>
  );
}

function Card({ title, hint, action, children, id }: { title?: string; hint?: string; action?: React.ReactNode; children: React.ReactNode; id?: string | undefined }) {
  return (
    <section id={id} className="scroll-mt-28 rounded-xl border border-border bg-card p-4">
      {(title || action) && (
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            {title && <h3 className="text-[14px] font-extrabold">{title}</h3>}
            {hint && <p className="mt-0.5 text-[11.5px] text-muted-foreground">{hint}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-3">
      <span className="min-w-0">
        <span className="block text-[13px] font-bold leading-6">{label}</span>
        {description && <span className="block text-[11.5px] text-muted-foreground">{description}</span>}
      </span>
      <EditorSwitch label={label} checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

function videoDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(v.duration || 0);
    };
    v.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(0);
    };
    v.src = url;
  });
}

/**
 * Editor completo do produto (duas colunas, estilo Shopify), aberto a partir da central de catálogo.
 * Usa as mesmas funções de salvamento do gerenciador clássico — nenhum dado é duplicado.
 */
export function CatalogProductEditor({
  id,
  storeId,
  collections,
  onClose,
  onSaved,
  onDeleted,
  customPage,
}: {
  id: string;
  storeId: string;
  collections: CollectionChoice[];
  onClose: () => void;
  onSaved: () => Promise<unknown>;
  onDeleted: () => Promise<unknown>;
  /** Seções adicionais por produto, no rascunho/publicação do Editor Visual. */
  customPage?: CustomPageBridge | undefined;
}) {
  const load = useServerFn(getAdminProduct);
  const save = useServerFn(saveProductDetails);
  const upload = useServerFn(uploadProductImage);
  const createUpload = useServerFn(createMediaUpload);
  const finalizeUpload = useServerFn(finalizeMediaUpload);
  const remove = useServerFn(deleteProduct);

  const [d, setD] = useState<Detail | null>(null);
  const [price, setPrice] = useState("");
  const [previous, setPrevious] = useState("");
  const [stock, setStock] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const [tagDraft, setTagDraft] = useState("");
  const [richMode, setRichMode] = useState<boolean | null>(null);
  const [mainTab, setMainTab] = useState<string>("Informações");
  const [detailsSection, setDetailsSection] = useState<string | null>(null);
  const [detailsPickerOpen, setDetailsPickerOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    setD(null);
    setDetailsSection(null);
    setDetailsPickerOpen(false);
    load({ data: { id, store_id: storeId } })
      .then((p) => {
        if (!alive) return;
        setD({ ...p, sections: p.sections ?? {}, creator_videos: p.creator_videos ?? [], reviews: p.reviews ?? [], description: p.description ?? [], specs: p.specs ?? [], media: p.media ?? [], protection: p.protection ?? {}, variants: p.variants ?? [], variant_combos: p.variant_combos ?? [], catalog: p.catalog ?? {} } as Detail);
        setPrice(moneyInput(p.price));
        setPrevious(comparePriceField(p.price, p.previous_price, moneyInput));
        setStock(String(p.stock));
        setRichMode(null);
      })
      .catch((e) => toast.error(e instanceof Error ? e.message : "Erro ao carregar."));
    return () => {
      alive = false;
    };
  }, [id, storeId, load]);

  if (!d) return <div className="grid min-h-[60vh] place-items-center"><Loader2 className="animate-spin text-muted-foreground" /></div>;

  const set = <K extends keyof Detail>(k: K, v: Detail[K]) => setD({ ...d, [k]: v });
  const catalog = (d.catalog ?? {}) as ProductCatalog;
  const setCatalog = (patch: Partial<ProductCatalog>) => set("catalog", { ...catalog, ...patch } as Detail["catalog"]);
  const status = catalogStatus({ active: d.active, catalog });
  const setStatus = (s: CatalogStatus) => setD({ ...d, catalog: { ...catalog, status: s } as Detail["catalog"], active: s === "active" });
  const media = d.media as Media[];
  const video = { ...DEFAULT_PRODUCT_VIDEO, ...(catalog.product_video ?? {}) };
  const useRich = richMode ?? (catalog.description_html != null || d.description.length === 0);
  const detailsPage = customPage ? normalizeProductDetailsPage(resolveProductDetailsStarter(customPage.pages, storeId, { id: d.id, slug: d.slug, media })) : null;
  const setDetailsPage = (page: ProductCustomPage) => customPage?.setPages(setProductPage(customPage.pages, d.id, normalizeProductDetailsPage(page)!));


  const off = discountPercent(num(price), num(previous));
  const productUrl = `${window.location.origin}/produto/${d.slug}`;

  const moveMedia = (i: number, dir: -1 | 1) => set("media", move(media, i, dir) as Detail["media"]);

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    const added: Media[] = [];
    for (const f of Array.from(files)) {
      if (f.size > 7 * 1024 * 1024) {
        toast.error(`${f.name}: máximo 7 MB.`);
        continue;
      }
      const type = f.type as "image/jpeg" | "image/png" | "image/webp" | "image/gif";
      if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(type)) {
        toast.error(`${f.name}: formato não suportado.`);
        continue;
      }
      const r = await upload({ data: { filename: f.name, contentType: type, base64: await fileToBase64(f) } });
      if (r.ok) added.push({ type: "image", url: r.url, alt: d!.name });
      else toast.error(r.error);
    }
    setD((cur) => (cur ? { ...cur, media: [...cur.media, ...added] as Detail["media"] } : cur));
    setUploading(false);
  };

  const uploadOne = async (file: File, apply: (url: string) => void) => {
    setUploading(true);
    try {
      apply(await uploadMedia(file, createUpload as never, finalizeUpload as never));
      toast.success("Arquivo enviado.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha no envio.");
    } finally {
      setUploading(false);
    }
  };

  const pickProductVideo = async (file?: File) => {
    if (!file) return;
    if (!["video/mp4", "video/webm", "video/quicktime"].includes(file.type)) {
      toast.error("Use MP4, WebM ou MOV.");
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      toast.error("Vídeo maior que 100 MB.");
      return;
    }
    const duration = await videoDuration(file);
    if (duration > 600) {
      toast.error("Vídeo com mais de 10 minutos. Envie um trecho menor.");
      return;
    }
    await uploadOne(file, (url) => setCatalog({ product_video: { ...video, url } }));
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const cleanGroups = (d.variants ?? [])
      .map((g) => ({ ...g, label: g.label.trim() || g.name, use_image: g.use_image === true, options: g.options.filter((o) => o.label.trim()) }))
      .filter((g) => g.options.length > 0);
    const validKeys = allComboKeys(cleanGroups);
    try {
      const r = await save({
        data: {
          id: d.id,
          store_id: storeId,
          name: d.name,
          title: d.title,
          subtitle: d.subtitle?.trim() ? d.subtitle : null,
          slug: d.slug,
          price: num(price),
          previous_price: num(previous),
          stock: Math.round(num(stock)),
          active: status === "active",
          warranty: d.warranty?.trim() ? d.warranty : null,
          rating: Number(d.rating),
          reviews_count: Math.round(Number(d.reviews_count)),
          sold_count: Math.round(Number(d.sold_count)),
          media: d.media,
          specs: d.specs.filter((s) => s.label.trim() && s.value.trim()),
          protection: {
            title: d.protection.title?.trim() || "Proteção do cliente",
            subtitle: d.protection.subtitle?.trim() || "Compra 100% garantida do início ao fim",
            items: (d.protection.items ?? []).filter((item) => item.trim()),
          },
          creator_videos: (d.creator_videos ?? []).filter((v) => v.video || v.thumb).map((v) => ({ ...v, handle: v.handle ?? "", thumb: v.thumb || "" })).slice(0, 7),
          reviews: (d.reviews ?? []).filter((review) => review.name?.trim() && review.text?.trim()).map((r) => ({ ...r, rating: Number(r.rating) || 5 })),
          description: (d.description ?? []).filter((b) => b.type === "spacer" || (b.type === "list" ? (b.items ?? []).some((i) => i?.trim()) : "url" in b ? b.url?.trim() : b.text?.trim())),
          sections: d.sections ?? {},
          variants: cleanGroups,
          variant_combos: (d.variant_combos ?? []).filter((c) => validKeys.includes(c.key)).map((c) => ({ ...c, sku: c.sku?.trim() ? c.sku.trim() : null })),
          display: {
            ...(d.display ?? {}),
            reviews_label: d.display?.reviews_label?.trim() ? d.display.reviews_label.trim() : null,
            sold_label: d.display?.sold_label?.trim() ? d.display.sold_label.trim() : null,
            badge1_text: d.display?.badge1_text?.trim() ? d.display.badge1_text.trim() : null,
            badge2_text: d.display?.badge2_text?.trim() ? d.display.badge2_text.trim() : null,
            wa_seal_text: d.display?.wa_seal_text?.trim() ? d.display.wa_seal_text.trim() : null,
            wa_seal_number: d.display?.wa_seal_number?.replace(/\D/g, "") || null,
            wa_seal_message: d.display?.wa_seal_message?.trim() ? d.display.wa_seal_message.trim() : null,
            rs_title: d.display?.rs_title?.trim() ? d.display.rs_title.trim() : null,
            rs_max: d.display?.rs_max?.trim() ? d.display.rs_max.trim() : null,
          },
          catalog: { ...catalog, status },
        },
      });
      if (!r.ok) toast.error(r.error);
      else {
        toast.success("Produto salvo.");
        await onSaved();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Verifique os campos.");
    } finally {
      setSaving(false);
    }
  };

  const badges = catalog.badges ?? [];
  const setBadges = (next: ProductBadge[]) => setCatalog({ badges: next });

  return (
    <form onSubmit={(e) => void onSubmit(e)} className="flex min-h-full flex-col">
      {/* Barra superior fixa */}
      <div className="sticky top-0 z-30 flex items-center gap-2 border-b border-border bg-card px-3 py-2.5">
        <button type="button" onClick={onClose} aria-label="Voltar para a lista" className="grid size-9 shrink-0 place-items-center rounded-lg transition-colors hover:bg-surface active:bg-surface-strong">
          <ArrowLeft size={18} />
        </button>
        <h2 className="min-w-0 truncate text-[14.5px] font-extrabold">{d.title || d.name}</h2>
        <span
          className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[10.5px] font-extrabold uppercase ${
            status === "active" ? "bg-success-soft text-success" : status === "draft" ? "bg-surface-strong text-muted-foreground" : "bg-foreground/80 text-background"
          }`}
        >
          {STATUS_LABEL[status]}
        </span>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {customPage && <ProductPageDraftActions bridge={customPage} productSlug={d.slug} />}
          <a href={`/produto/${d.slug}`} target="_blank" rel="noreferrer" aria-label="Ver na loja" className={btnCls}>
            <ExternalLink size={15} /> <span className="hidden sm:inline">Loja publicada</span>
          </a>
          <button type="submit" disabled={saving || uploading} className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-4 text-[12.5px] font-extrabold text-primary-foreground transition-opacity hover:opacity-90 active:opacity-80 disabled:opacity-60">
            {saving ? <Loader2 size={15} className="animate-spin" /> : null} Salvar
          </button>
        </div>
      </div>

      {customPage && (
        <div className="border-b border-border bg-card px-3 sm:px-5">
          <div className="mx-auto flex w-full max-w-[1180px] gap-1 overflow-x-auto py-2 [scrollbar-width:none]" role="tablist" aria-label="Seções do cadastro do produto">
            {([["main", "Informações", ""], ["main", "Mídias", "cpe-media"], ["main", "Variantes", "cpe-variants"]] as const).map(([v, label, anchor]) => {
              const active = mainTab === label;
              return (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    if (v === "main") setMainTab(label);
                    requestAnimationFrame(() => (anchor ? document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth", block: "start" }) : window.scrollTo?.({ top: 0 })));
                  }}
                  className={`inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg px-3.5 text-[12.5px] font-bold transition-colors duration-150 ${active ? "bg-primary text-primary-foreground" : "bg-surface text-foreground hover:bg-surface-strong"}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className={`mx-auto grid w-full max-w-[1180px] flex-1 items-start gap-4 p-3 sm:p-5 lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_320px]`}>
        {/* Coluna principal */}
        <div className="space-y-4">
          <Card>
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Título</span>
              <input value={d.title} onChange={(e) => set("title", e.target.value)} className={inputCls} />
            </label>
            <div id="cpe-product-description" className="mt-4 scroll-mt-32">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Detalhes do produto</span>
              <ProductDetailsEditor
                page={detailsPage} value={catalog.description_html ?? blocksToHtml(d.description)}
                onChange={html => { setCatalog({ description_html: html }); setRichMode(true); }}
                onPageChange={setDetailsPage} selectedId={detailsSection} onSelect={setDetailsSection}
                onAdd={() => setDetailsPickerOpen(true)} storeId={storeId} productId={d.id} upload={uploadOne} bridge={customPage}
              />
            </div>
          </Card>

          {customPage && <div id="cpe-additional-sections" className="scroll-mt-32">
            <ProductCustomPagePanel key={`${storeId}:${d.id}`} embedded bridge={customPage} productId={d.id} productSlug={d.slug} productName={d.title || d.name} productMedia={media} upload={uploadOne} inlineEditor={{ selectedId: detailsSection, select: setDetailsSection, pickerOpen: detailsPickerOpen, setPickerOpen: setDetailsPickerOpen }} onNavigate={() => setMainTab('Informações')} onEditDescription={() => { setDetailsSection(null); setMainTab('Informações'); requestAnimationFrame(() => { const field = document.getElementById('cpe-product-description'); field?.scrollIntoView({ behavior: 'smooth', block: 'start' }); field?.querySelector<HTMLElement>('[contenteditable="true"]')?.focus({ preventScroll: true }); }); }} />
          </div>}


          <Card id="cpe-media" title="Mídia" hint="A primeira imagem é a principal. Arraste ou use as setas para reordenar.">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {media.map((m, i) => (
                <div
                  key={`${m.url}-${i}`}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", String(i))}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const from = Number(e.dataTransfer.getData("text/plain"));
                    if (Number.isInteger(from)) set("media", moveTo(media, from, i) as Detail["media"]);
                  }}
                  className="group relative overflow-hidden rounded-lg border border-border"
                >
                  <img src={m.type === "video" ? (m.poster ?? "") : m.url} alt={m.alt ?? ""} className="aspect-square w-full bg-card object-contain" />
                  {i === 0 && <span className="absolute left-1 top-1 rounded bg-foreground/85 px-1.5 py-0.5 text-[10px] font-bold text-background">Principal</span>}
                  {m.type === "video" && <span className="absolute right-1 top-1 rounded bg-foreground/70 px-1.5 py-0.5 text-[10px] font-bold text-background">Vídeo</span>}
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between border-t border-border bg-card/95 p-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
                    <button type="button" aria-label="Mover para trás" disabled={i === 0} onClick={() => moveMedia(i, -1)} className="grid size-7 place-items-center rounded-md transition-colors hover:bg-surface disabled:opacity-30"><ArrowLeft size={14} /></button>
                    <button type="button" aria-label="Remover imagem" onClick={() => set("media", media.filter((_, k) => k !== i) as Detail["media"])} className="grid size-7 place-items-center rounded-md text-destructive transition-colors hover:bg-surface"><Trash2 size={14} /></button>
                    <button type="button" aria-label="Mover para frente" disabled={i === media.length - 1} onClick={() => moveMedia(i, 1)} className="grid size-7 place-items-center rounded-md transition-colors hover:bg-surface disabled:opacity-30"><ArrowRight size={14} /></button>
                  </div>
                </div>
              ))}
              <label aria-label="Adicionar mídia" className="grid aspect-square cursor-pointer place-items-center rounded-lg border border-dashed border-border text-center text-[11.5px] font-semibold text-muted-foreground transition-colors hover:border-primary/50 hover:bg-surface">
                {uploading ? <Loader2 className="animate-spin" /> : <Plus size={20} />}
                <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden disabled={uploading} onChange={(e) => { void onFiles(e.target.files); e.target.value = ""; }} />
              </label>
            </div>
            <div className="mt-3 flex items-stretch gap-2">
              <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="ou cole o link de uma imagem (https://…)" className={inputCls} />
              <button
                type="button"
                onClick={() => {
                  if (!/^https?:\/\//.test(imageUrl.trim())) {
                    toast.error("Link inválido.");
                    return;
                  }
                  set("media", [...media, { type: "image", url: imageUrl.trim(), alt: d.name }] as Detail["media"]);
                  setImageUrl("");
                }}
                className={btnCls}
              >
                Adicionar
              </button>
            </div>
          </Card>

          <Card id="cpe-product-badges" title="Selos com ícones" hint="Exclusivos deste produto. Aparecem abaixo das miniaturas das fotos e antes do título na loja. O selo sobre a foto é configurado separadamente.">
            <button
              type="button"
              disabled={badges.length >= 12}
              onClick={() => setBadges([...badges, { text: "", color: "#ffffff", bg: "#652541", icon: "star", visible: true }])}
              className={`${btnCls} w-full`}
            >
              <Plus size={14} /> Adicionar selo
            </button>
            <div className="mt-3 space-y-2">
              {badges.map((b, i) => (
                <div key={i} className={`space-y-2 rounded-lg border border-border p-2.5 ${b.visible ? "" : "opacity-60"}`}>
                  <div className="flex items-center gap-1.5">
                    <span className="flex shrink-0 flex-col">
                      <button type="button" aria-label="Subir selo" onClick={() => setBadges(move(badges, i, -1))} className="grid h-4 w-6 place-items-center rounded text-muted-foreground hover:bg-surface"><ChevronUp size={13} /></button>
                      <button type="button" aria-label="Descer selo" onClick={() => setBadges(move(badges, i, 1))} className="grid h-4 w-6 place-items-center rounded text-muted-foreground hover:bg-surface"><ChevronDown size={13} /></button>
                    </span>
                    <input aria-label="Texto do selo" placeholder="Digite o texto do selo" maxLength={40} value={b.text} onChange={(e) => setBadges(badges.map((x, k) => (k === i ? { ...x, text: e.target.value } : x)))} className={`${inputCls} h-8 py-1 text-[12px]`} />
                    <button type="button" aria-label="Remover selo" onClick={() => setBadges(badges.filter((_, k) => k !== i))} className="grid size-8 shrink-0 place-items-center rounded-md text-destructive hover:bg-surface"><X size={15} /></button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase text-muted-foreground">
                      Texto e ícone
                      <input type="color" value={b.color} onChange={(e) => setBadges(badges.map((x, k) => (k === i ? { ...x, color: e.target.value } : x)))} className="h-7 w-9 rounded border border-input" aria-label="Cor do texto e ícone" />
                    </label>
                    <HexColorInput label="Cor do texto e ícone" value={b.color} onChange={(v) => setBadges(badges.map((x, k) => (k === i ? { ...x, color: v } : x)))} className="h-7" />
                    <label className="flex items-center gap-1 text-[11px]">
                      Fundo <input type="color" aria-label="Cor de fundo do selo" value={b.bg ?? "#ffffff"} onChange={e => setBadges(badges.map((x, k) => k === i ? { ...x, bg: e.target.value } : x))} className="h-7 w-9" />
                    </label>
                    <HexColorInput label="Cor de fundo do selo" value={b.bg ?? "#ffffff"} onChange={v => setBadges(badges.map((x, k) => k === i ? { ...x, bg: v } : x))} className="h-7" />
                    <label className="flex items-center gap-1 text-[11px]"><input type="checkbox" checked={!b.bg} onChange={e => setBadges(badges.map((x,k) => { if (k !== i) return x; if (!e.target.checked) return { ...x, bg: "#652541" }; const { bg, ...rest } = x; return rest; }))} />Sem fundo</label>
                    <select value={b.icon} onChange={(e) => setBadges(badges.map((x, k) => (k === i ? { ...x, icon: e.target.value } : x)))} className="h-8 rounded-md border border-input bg-card px-2 text-[11.5px]" aria-label="Ícone do selo">
                      {Object.keys(PRODUCT_BADGE_ICON_LABELS).map((k) => (
                        <option key={k} value={k}>{PRODUCT_BADGE_ICON_LABELS[k]}</option>
                      ))}
                    </select>
                    <label className="flex items-center gap-1 text-[11px] font-semibold">
                      <input type="checkbox" checked={b.visible} onChange={(e) => setBadges(badges.map((x, k) => (k === i ? { ...x, visible: e.target.checked } : x)))} /> Visível
                    </label>
                  </div>
                  <div role="list"><ProductBadgeChip badge={{ ...b, text: b.text || "Seu selo" }} /></div>
                </div>
              ))}
            </div>
            {badges.some((b) => b.visible && b.text.trim()) && (
              <div className="mt-3">
                <p className="mb-1.5 text-[10.5px] font-bold uppercase tracking-wide text-muted-foreground">Pré-visualização na loja</p>
                <div className="rounded-lg bg-surface p-2.5"><ProductBadges catalog={catalog} /></div>
              </div>
            )}
          </Card>

          <Card id="cpe-gallery-badge" title="Selo Promocional da Galeria" hint="Selo exclusivo deste produto, no canto inferior esquerdo da foto. Tem prioridade sobre o selo geral da Página de produto.">
            <div className="space-y-4">
              <div className="relative h-24 overflow-hidden rounded-lg border border-border bg-muted" aria-label="Pré-visualização do selo">
                {(() => { const b = resolveGalleryBadge(d.sections.gallery_badge ?? undefined); return b ? <GalleryBadge badge={b} /> : <p className="grid h-full place-items-center text-xs text-muted-foreground">Selo desligado ou sem texto</p>; })()}
              </div>
              <GalleryBadgeFields raw={d.sections.gallery_badge ?? {}} onChange={(next) => set("sections", { ...d.sections, gallery_badge: next })} />
              {d.sections.gallery_badge && <button type="button" className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-secondary" onClick={() => { const { gallery_badge: _g, ...rest } = d.sections; set("sections", rest); }}>Usar o selo geral da loja</button>}
            </div>
          </Card>
          <Card title="Vídeo do produto" hint="1 vídeo por produto. Aparece como bolinha em loop sobre a imagem, quando ativado no modelo da página.">
            {video.url ? (
              <div className="space-y-3">
                <video src={video.url} controls preload="metadata" playsInline muted={video.autoplay} loop={video.loop} className="max-h-64 w-full rounded-lg bg-foreground/5" />
                <div className="flex flex-wrap gap-2">
                  <UploadBtn label="Substituir vídeo" accept={VIDEO_ACCEPT} onFile={(f) => void pickProductVideo(f)} />
                  <button type="button" onClick={() => setCatalog({ product_video: { ...video, url: null } })} className={`${btnCls} text-destructive`}>
                    <Trash2 size={13} /> Remover
                  </button>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <Toggle label="Exibir na página do produto" checked={video.enabled} onChange={(v) => setCatalog({ product_video: { ...video, enabled: v } })} />
                  <Toggle label="Reprodução automática (sem som)" checked={video.autoplay} onChange={(v) => setCatalog({ product_video: { ...video, autoplay: v } })} />
                  <Toggle label="Repetir em loop" checked={video.loop} onChange={(v) => setCatalog({ product_video: { ...video, loop: v } })} />
                  <Toggle label="Abrir ampliado ao clicar" checked={video.expand} onChange={(v) => setCatalog({ product_video: { ...video, expand: v } })} />
                </div>
              </div>
            ) : (
              <label className="grid cursor-pointer place-items-center gap-2 rounded-lg border border-dashed border-border px-4 py-10 text-center">
                <Video size={22} className="text-muted-foreground" />
                <span className="text-[13px] font-bold">Enviar vídeo do produto</span>
                <span className="text-[11px] text-muted-foreground">MP4, WebM ou MOV — até 100 MB e 10 minutos</span>
                <input type="file" hidden accept={VIDEO_ACCEPT} disabled={uploading} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void pickProductVideo(f); }} />
              </label>
            )}
          </Card>

          <Card title="Vídeos verticais (Reels)" hint="Vídeos 9:16 exibidos como reels na página deste produto. Se nenhum for adicionado, serão exibidos os vídeos padrão configurados no editor do tema. Opcional.">
            <div className="space-y-2">
              {d.creator_videos.map((v, i) => {
                const upd = (patch: Partial<CreatorVideo>) => set("creator_videos", d.creator_videos.map((x, k) => (k === i ? { ...x, ...patch } : x)));
                return (
                  <DragCard key={i} list="reels" index={i} onMove={(from, to) => set("creator_videos", moveTo(d.creator_videos, from, to))}>
                    <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-3">
                      <div className="aspect-[9/16] overflow-hidden rounded-lg bg-surface">
                        {v.video ? <StreamVideo src={v.video} poster={v.thumb || pandaThumb(v.video) || undefined} preload="metadata" muted playsInline className="size-full object-cover" /> : v.thumb ? <img src={v.thumb} alt="" className="size-full object-cover" /> : null}
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1 text-[11px] font-bold uppercase text-muted-foreground"><DragHandle /> Reel {i + 1}</span>
                          <Order onUp={() => set("creator_videos", move(d.creator_videos, i, -1))} onDown={() => set("creator_videos", move(d.creator_videos, i, 1))} onRemove={() => set("creator_videos", d.creator_videos.filter((_, k) => k !== i))} />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <UploadBtn label={v.video ? "Substituir vídeo" : "Enviar vídeo"} accept={VIDEO_ACCEPT} onFile={(f) => uploadOne(f, (url) => upd({ video: url }))} />
                          <UploadBtn label={v.thumb ? "Substituir capa" : "Capa (opcional)"} accept={IMAGE_ACCEPT} onFile={(f) => uploadOne(f, (url) => upd({ thumb: url }))} />
                        </div>
                        <input value={v.title ?? ""} placeholder="Título curto (ex.: Antes e depois)" onChange={(e) => upd({ title: e.target.value })} className={inputCls} />
                        <input value={v.handle} placeholder="@ do criador (opcional)" onChange={(e) => upd({ handle: e.target.value })} className={inputCls} />
                      </div>
                    </div>
                  </DragCard>
                );
              })}
              {d.creator_videos.length < 7 && (
                <label className="grid cursor-pointer place-items-center gap-1.5 rounded-lg border border-dashed border-border px-4 py-6 text-center text-[12.5px] font-bold">
                  <Plus size={16} /> Adicionar vídeo vertical
                  <input type="file" hidden accept={VIDEO_ACCEPT} disabled={uploading} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void uploadOne(f, (url) => set("creator_videos", [...d.creator_videos, { handle: "", thumb: "", video: url, show_title: true, show_handle: true }])); }} />
                </label>
              )}
            </div>
          </Card>

          <Card title="Preço">
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Preço</span>
                <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className={`${inputCls} tnum`} />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Preço de comparação</span>
                <input inputMode="decimal" value={previous} onChange={(e) => setPrevious(e.target.value)} placeholder="Opcional — vazio = sem desconto" className={`${inputCls} tnum`} />
              </label>
            </div>
            <p className="mt-2 text-[12px] text-muted-foreground">
              Desconto calculado: <b>{off}%</b> · Economia: <b>{brl(savings(num(price), num(previous)))}</b>
            </p>
          </Card>

          <Card
            title="Estoque"
            action={
              <label className="flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                Estoque rastreado
                <EditorSwitch label="Estoque rastreado" checked={catalog.stock_tracked === true} onCheckedChange={(v) => setCatalog({ stock_tracked: v })} />
              </label>
            }
          >
            {catalog.stock_tracked === true ? (
              <label className="block max-w-48">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Quantidade disponível</span>
                <input inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value)} className={`${inputCls} tnum`} />
              </label>
            ) : (
              <p className="text-[12.5px] text-muted-foreground">Estoque não monitorado. As vendas continuam sem baixa automática — o comportamento atual da loja é mantido.</p>
            )}
          </Card>

          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <button type="button" onClick={() => setMoreOpen((o) => !o)} className="flex w-full items-center justify-between px-4 py-3.5 text-left">
              <span className="text-[14px] font-extrabold">Mais detalhes</span>
              <ChevronDown size={18} className={`transition-transform ${moreOpen ? "rotate-180" : ""}`} />
            </button>
            {moreOpen && (
              <div className="space-y-5 border-t border-border p-4">
                {!useRich && (
                  <Group title="Descrição (blocos)">
                    <Field numeric={false} label="Título da descrição" value={d.sections.description_title ?? ""} onChange={(v) => set("sections", { ...d.sections, description_title: v })} />
                    {d.description.map((block, i) => (
                      <DragCard key={i} list="description" index={i} onMove={(from, to) => set("description", moveTo(d.description, from, to))}>
                        <DescriptionEditor
                          block={block as DescriptionBlock}
                          onChange={(next) => set("description", d.description.map((x, k) => (k === i ? next : x)) as Detail["description"])}
                          onRemove={() => set("description", d.description.filter((_, k) => k !== i))}
                          onUp={() => set("description", move(d.description, i, -1))}
                          onDown={() => set("description", move(d.description, i, 1))}
                          onUpload={(f, apply) => uploadOne(f, apply)}
                        />
                      </DragCard>
                    ))}
                    <div className="flex flex-wrap gap-2">
                      {([
                        ["Título", { type: "heading", text: "Novo título" }],
                        ["Subtítulo", { type: "subheading", text: "Novo subtítulo" }],
                        ["Texto", { type: "paragraph", text: "Novo texto" }],
                        ["Lista", { type: "list", items: ["Novo item"] }],
                        ["Imagem", { type: "image", url: "", alt: "" }],
                        ["Vídeo", { type: "video", url: "" }],
                        ["Espaçamento", { type: "spacer", size: "md" }],
                      ] as const).map(([label, block]) => (
                        <button key={label} type="button" onClick={() => set("description", [...d.description, { ...block } as Detail["description"][number]])} className={btnCls}><Plus size={13} /> {label}</button>
                      ))}
                    </div>
                  </Group>
                )}
                <ProductAdvancedSections d={d} set={set} price={num(price)} previous={num(previous)} />
              </div>
            )}
          </div>

          <Card
            title="Frete (uso técnico)"
            hint="Serve para calcular as taxas no checkout quando a integração é feita via API; não use este campo se você usa o frete padrão."
            action={
              <label className="flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                Ativar frete
                <EditorSwitch label="Ativar frete técnico" checked={catalog.shipping_tech?.enabled === true} onCheckedChange={(v) => setCatalog({ shipping_tech: { ...(catalog.shipping_tech ?? {}), enabled: v } })} />
              </label>
            }
          >
            {catalog.shipping_tech?.enabled === true && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Field label="Peso (kg)" value={catalog.shipping_tech?.weight ?? ""} onChange={(v) => setCatalog({ shipping_tech: { ...(catalog.shipping_tech ?? { enabled: true }), weight: v } })} />
                <Field label="Altura (cm)" value={catalog.shipping_tech?.height ?? ""} onChange={(v) => setCatalog({ shipping_tech: { ...(catalog.shipping_tech ?? { enabled: true }), height: v } })} />
                <Field label="Largura (cm)" value={catalog.shipping_tech?.width ?? ""} onChange={(v) => setCatalog({ shipping_tech: { ...(catalog.shipping_tech ?? { enabled: true }), width: v } })} />
                <Field label="Comprimento (cm)" value={catalog.shipping_tech?.length ?? ""} onChange={(v) => setCatalog({ shipping_tech: { ...(catalog.shipping_tech ?? { enabled: true }), length: v } })} />
              </div>
            )}
          </Card>

          <Card id="cpe-variants" title="Variantes">
            <VariantsEditor
              key={`${storeId}:${d.id}`}
              media={media}
              groups={(d.variants ?? []) as VariantGroup[]}
              combos={(d.variant_combos ?? []) as VariantCombo[]}
              price={num(price)}
              previousPrice={num(previous)}
              onGroups={(next) => set("variants", next as Detail["variants"])}
              onCombos={(next) => set("variant_combos", next as Detail["variant_combos"])}
              uploadOne={uploadOne}
              uploading={uploading}
            />
          </Card>

          <Card title={`Avaliações do produto (${d.reviews.length} cadastradas)`} hint="Importe por CSV, edite, fixe e organize. Tudo vale só para este produto.">
            <div className="space-y-3">
              <ProductReviewSummaryFields key={`${storeId}:${d.id}:summary`} product={d} disabled={uploading || saving} onChange={review_summary => setD(current => current && current.id === d.id ? { ...current, display: { ...current.display, review_summary } } : current)} />
              <div className="max-w-[240px]">
                <Field label="Vendidos" value={String(d.sold_count)} onChange={(v) => set("sold_count", Math.max(0, Math.round(num(v))))} />
              </div>
              <ProductReviewsEditor key={`${storeId}:${d.id}`} productName={d.title || d.name} reviews={d.reviews} displayedCount={shownReviewSummary(d).count} disabled={uploading || saving} onBusyChange={setUploading} upload={file => uploadMedia(file, createUpload as never, finalizeUpload as never)} onChange={update => setD(current => current && current.id === d.id ? { ...current, reviews: update(current.reviews) } : current)} />
            </div>
          </Card>

          <Card title="SEO do produto">
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Identificador da URL</span>
              <span className="flex items-center overflow-hidden rounded-lg border border-input bg-card focus-within:border-primary">
                <span className="border-r border-border bg-surface px-3 py-2 text-[13px] text-muted-foreground">produto/</span>
                <input value={d.slug} onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} className="w-full px-3 py-2 text-[13px] outline-none" />
                {d.slug.length >= 2 && <Check size={15} className="mx-2 shrink-0 text-success" />}
              </span>
            </label>
            <p className="mt-2 break-all text-[11.5px] text-muted-foreground">URL: {productUrl}</p>
            <div className="mt-2 flex gap-2">
              <a href={productUrl} target="_blank" rel="noreferrer" className={btnCls}><ExternalLink size={13} /> Abrir</a>
              <button type="button" onClick={() => { void navigator.clipboard.writeText(productUrl); toast.success("Link copiado."); }} className={btnCls}><Copy size={13} /> Copiar</button>
            </div>
            <div className="mt-3 space-y-3">
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Título SEO</span>
                <input maxLength={120} value={catalog.seo_title ?? ""} onChange={(e) => setCatalog({ seo_title: e.target.value })} placeholder={d.title} className={inputCls} />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Descrição SEO</span>
                <textarea maxLength={320} rows={3} value={catalog.seo_description ?? ""} onChange={(e) => setCatalog({ seo_description: e.target.value })} placeholder={d.subtitle ?? "Resumo do produto para o Google"} className={inputCls} />
              </label>
            </div>
          </Card>
        </div>

        {/* Coluna lateral */}
        <div className="space-y-4">
          <Card title="Status">
            <select value={status} onChange={(e) => setStatus(e.target.value as CatalogStatus)} className={inputCls} aria-label="Status do produto">
              <option value="active">Ativo</option>
              <option value="draft">Rascunho</option>
              <option value="archived">Arquivado</option>
            </select>
            <p className="mt-2 text-[11.5px] text-muted-foreground">Só produtos ativos aparecem na loja.</p>
          </Card>

          <Card title="Publicado em">
            <div className="space-y-3">
              <div className="grid min-h-6 grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-x-2.5">
                <Eye size={15} className="text-muted-foreground" />
                <span className="min-w-0 text-[12.5px] font-semibold leading-snug">Loja Virtual</span>
                <EditorSwitch label="Publicar na loja virtual" checked={status === "active"} onCheckedChange={(v) => setStatus(v ? "active" : "draft")} />
              </div>
              {(["Catálogo Facebook/Instagram", "Google Merchant Center"] as const).map((channel) => (
                <div key={channel} className="grid min-h-6 grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-x-2.5">
                  <Tag size={15} className="text-muted-foreground" />
                  <span className="min-w-0 break-words text-[12.5px] font-semibold leading-snug">{channel.replace("/", "/\u200b")}</span>
                  <span className="whitespace-nowrap rounded-full bg-surface-strong px-2 py-0.5 text-[9.5px] font-bold uppercase leading-4 tracking-wide text-muted-foreground">Não configurado</span>
                </div>
              ))}
              <p className="border-t border-border pt-3 text-[11px] text-muted-foreground">Canais externos só podem ser ativados quando a integração correspondente estiver conectada.</p>
            </div>
          </Card>

          <Card title="Visualização">
            <div className="overflow-hidden rounded-lg border border-border">
              <div className="grid aspect-square place-items-center bg-surface">
                {media[0] ? <img src={media[0].type === "video" ? (media[0].poster ?? "") : media[0].url} alt="" className="size-full object-cover" /> : <ImagePlus size={22} className="text-muted-foreground" />}
              </div>
              <div className="p-3">
                <p className="line-clamp-2 text-[12.5px] font-bold">{d.title || d.name}</p>
                <p className="mt-1 text-[14px] font-extrabold text-success">
                  {brl(num(price))} {off > 0 && <span className="ml-1 text-[11.5px] font-semibold text-muted-foreground line-through">{brl(num(previous))}</span>}
                </p>
              </div>
            </div>
          </Card>

          <Card title="Organização do produto">
            <div className="space-y-3">
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Tipo</span>
                <input value={catalog.product_type ?? ""} onChange={(e) => setCatalog({ product_type: e.target.value })} placeholder="Ex: pets, eletrônicos, roupas" className={inputCls} />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Fabricante</span>
                <input value={catalog.vendor ?? ""} onChange={(e) => setCatalog({ vendor: e.target.value })} placeholder="Nome do fabricante" className={inputCls} />
              </label>
              <div>
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Coleções</span>
                {collections.length === 0 ? (
                  <p className="rounded-lg bg-surface px-3 py-2 text-[11.5px] text-muted-foreground">Nenhuma coleção criada. Crie em Editor Visual → Página inicial → Coleção.</p>
                ) : (
                  <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
                    {collections.map((c) => (
                      <label key={c.id} className="flex items-center gap-2 text-[12.5px] font-semibold">
                        <input
                          type="checkbox"
                          checked={(catalog.collections ?? []).includes(c.id)}
                          onChange={(e) => setCatalog({ collections: e.target.checked ? [...(catalog.collections ?? []), c.id] : (catalog.collections ?? []).filter((x) => x !== c.id) })}
                        />
                        {c.title}
                      </label>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Tags</span>
                <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-input bg-card px-2 py-1.5">
                  {(catalog.tags ?? []).map((t) => (
                    <span key={t} className="inline-flex items-center gap-1 rounded-full bg-surface-strong px-2 py-0.5 text-[11px] font-bold">
                      {t}
                      <button type="button" aria-label={`Remover tag ${t}`} onClick={() => setCatalog({ tags: (catalog.tags ?? []).filter((x) => x !== t) })}><X size={11} /></button>
                    </span>
                  ))}
                  <input
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        const t = tagDraft.trim();
                        if (t && !(catalog.tags ?? []).includes(t)) setCatalog({ tags: [...(catalog.tags ?? []), t] });
                        setTagDraft("");
                      }
                    }}
                    placeholder="Pressione Enter para adicionar"
                    className="min-w-32 flex-1 bg-transparent px-1 py-1 text-[12px] outline-none"
                  />
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <Toggle
              label="Campo Personalizado"
              description="Permite que o comprador preencha uma informação no produto (ex: nome para personalização)."
              checked={catalog.custom_field?.enabled === true}
              onChange={(v) => setCatalog({ custom_field: { ...(catalog.custom_field ?? {}), enabled: v } })}
            />
            {catalog.custom_field?.enabled === true && (
              <input value={catalog.custom_field?.label ?? ""} onChange={(e) => setCatalog({ custom_field: { enabled: true, label: e.target.value } })} placeholder="Texto da pergunta (ex.: Nome para gravação)" className={`${inputCls} mt-3`} />
            )}
          </Card>

          <Card title="Tabela de medidas" hint="Aparece na página do produto em qualquer tema. Crie a tabela uma vez e use em vários produtos.">
            <select value={catalog.size_chart ?? ""} onChange={(e) => setCatalog({ size_chart: e.target.value || null })} className={inputCls} aria-label="Tabela de medidas">
              <option value="">Nenhuma (usa a tabela padrão da loja)</option>
              {(catalog.size_charts ?? []).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const name = window.prompt("Nome da tabela (ex.: Roupas infantis)");
                  if (!name?.trim()) return;
                  const id = `t${Date.now().toString(36)}`;
                  setCatalog({ size_charts: [...(catalog.size_charts ?? []), { id, name: name.trim(), content: "" }], size_chart: id });
                }}
                className={btnCls}
              >
                <Plus size={13} /> Nova tabela
              </button>
              {catalog.size_chart && (
                <button type="button" onClick={() => setCatalog({ size_charts: (catalog.size_charts ?? []).filter((c) => c.id !== catalog.size_chart), size_chart: null })} className={`${btnCls} text-destructive`}>
                  <Trash2 size={13} /> Excluir tabela
                </button>
              )}
            </div>
            {catalog.size_chart && (
              <textarea
                rows={5}
                value={(catalog.size_charts ?? []).find((c) => c.id === catalog.size_chart)?.content ?? ""}
                onChange={(e) => setCatalog({ size_charts: (catalog.size_charts ?? []).map((c) => (c.id === catalog.size_chart ? { ...c, content: e.target.value } : c)) })}
                placeholder={"Conteúdo da tabela. Uma linha por medida, ex.:\nP — Busto 86 cm — Cintura 66 cm\nM — Busto 90 cm — Cintura 70 cm"}
                className={`${inputCls} mt-2`}
              />
            )}
          </Card>

          <Card>
            <Toggle
              label="Campo de Imagem do Comprador"
              description="Permite que o comprador envie uma imagem do produto (ex: foto para personalização)."
              checked={catalog.buyer_image?.enabled === true}
              onChange={(v) => setCatalog({ buyer_image: { ...(catalog.buyer_image ?? {}), enabled: v } })}
            />
            {catalog.buyer_image?.enabled === true && (
              <input value={catalog.buyer_image?.label ?? ""} onChange={(e) => setCatalog({ buyer_image: { enabled: true, label: e.target.value } })} placeholder="Texto do envio (ex.: Envie a foto do pet)" className={`${inputCls} mt-3`} />
            )}
          </Card>



          <Card>
            <Toggle
              label="Descrição na fatura"
              description="Define como o produto será identificado na fatura do meio de pagamento. Não altera o nome exibido na loja nem nos pedidos. (opcional)"
              checked={catalog.invoice_description != null}
              onChange={(v) => setCatalog({ invoice_description: v ? d.name.slice(0, 60) : null })}
            />
            {catalog.invoice_description != null && (
              <input maxLength={60} value={catalog.invoice_description} onChange={(e) => setCatalog({ invoice_description: e.target.value })} className={`${inputCls} mt-3`} placeholder={d.name} />
            )}
          </Card>

          <Card title="Zona de perigo">
            <p className="text-[12px] text-muted-foreground">Excluir este produto permanentemente.</p>
            <button
              type="button"
              onClick={() => {
                if (!confirm(`Excluir "${d.name}" permanentemente? Essa ação não pode ser desfeita.`)) return;
                void remove({ data: { id: d.id, store_id: storeId } }).then(async (r) => {
                  if (!r.ok) {
                    toast.error(r.error ?? "Não foi possível excluir.");
                    return;
                  }
                  toast.success("Produto excluído.");
                  await onDeleted();
                });
              }}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-destructive px-4 py-2.5 text-[13px] font-extrabold text-destructive-foreground"
            >
              <Trash2 size={15} /> Excluir produto
            </button>
            <p className="mt-2 text-[11px] text-muted-foreground">Produtos com pedidos registrados não podem ser excluídos — arquive em vez disso. O histórico de vendas nunca é apagado.</p>
          </Card>
        </div>
      </div>
    </form>
  );
}

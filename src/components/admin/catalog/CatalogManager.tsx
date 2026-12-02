import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileUp,
  Layers,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { brl, moneyInput, parseMoney } from "@/lib/format";
import { bulkUpdateProducts, createBlankProduct, deleteProduct, duplicateProduct, importCatalogProducts } from "@/lib/admin.functions";
import { parseProductCsv, PRODUCT_CSV_MAX_BYTES, type ProductCsvRow } from "@/lib/catalog-csv";
import { downloadText } from "@/lib/reviews-csv";
import { catalogStatus, STATUS_LABEL, type CatalogStatus, type ProductCatalog } from "@/lib/product-catalog";
import type { Media } from "@/lib/product-types";
import type { AdminProduct, StoreChoice } from "@/components/admin/catalog/product-editor-types";
import { inputCls } from "@/components/admin/product-form-shared";
import { CatalogProductEditor } from "@/components/admin/catalog/CatalogProductEditor";
import type { CustomPageBridge } from "@/components/admin/catalog/ProductCustomPagePanel";

export type CatalogProduct = AdminProduct & { media?: Media[]; catalog?: ProductCatalog | null };
export type CollectionChoice = { id: string; title: string; product_ids?: string[] };

type Tab = "all" | CatalogStatus;

const TAB_LABEL: Record<Tab, string> = { all: "Todos", active: "Ativos", draft: "Rascunho", archived: "Arquivados" };

/**
 * Central de gerenciamento de produtos (Editor Visual > Catálogo > Produtos).
 * Mesma base de dados da área Produtos — lista, filtra, exporta, importa e abre o editor completo.
 */
export function CatalogManager({
  products,
  storeId,
  onChanged,
  stores = [],
  collections = [],
  customPage,
}: {
  products: CatalogProduct[];
  storeId: string;
  onChanged: () => Promise<unknown>;
  stores?: StoreChoice[];
  collections?: CollectionChoice[];
  customPage?: CustomPageBridge | undefined;
}) {
  const clone = useServerFn(duplicateProduct);
  const create = useServerFn(createBlankProduct);
  const remove = useServerFn(deleteProduct);
  const bulk = useServerFn(bulkUpdateProducts);
  const importProducts = useServerFn(importCatalogProducts);

  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [collectionFilter, setCollectionFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [sort, setSort] = useState<"default" | "name" | "price_asc" | "price_desc">("default");
  const [selected, setSelected] = useState<string[]>([]);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [busy, setBusy] = useState(false);

  const allTags = useMemo(() => [...new Set(products.flatMap((p) => p.catalog?.tags ?? []))].sort(), [products]);

  const counts = useMemo(() => {
    const c: Record<Tab, number> = { all: products.length, active: 0, draft: 0, archived: 0 };
    for (const p of products) c[catalogStatus(p)] += 1;
    return c;
  }, [products]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    const col = collections.find((c) => c.id === collectionFilter);
    let list = products.filter((p) => {
      if (tab !== "all" && catalogStatus(p) !== tab) return false;
      if (term && !`${p.title ?? ""} ${p.name} ${p.slug}`.toLowerCase().includes(term)) return false;
      if (col) {
        const inCollection = (col.product_ids ?? []).includes(p.id) || (p.catalog?.collections ?? []).includes(col.id);
        if (!inCollection) return false;
      }
      if (tagFilter && !(p.catalog?.tags ?? []).includes(tagFilter)) return false;
      return true;
    });
    if (sort === "name") list = [...list].sort((a, b) => (a.title || a.name).localeCompare(b.title || b.name));
    if (sort === "price_asc") list = [...list].sort((a, b) => a.price - b.price);
    if (sort === "price_desc") list = [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [products, tab, search, collectionFilter, tagFilter, sort, collections]);

  const allSelected = visible.length > 0 && visible.every((p) => selected.includes(p.id));

  async function run<T extends { ok: boolean; error?: string }>(fn: () => Promise<T>, success: string) {
    setBusy(true);
    try {
      const r = await fn();
      if (!r.ok) {
        toast.error(r.error ?? "Erro.");
        return r;
      }
      toast.success(success);
      await onChanged();
      return r;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro inesperado.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  function exportCsv() {
    const header = "nome;endereco;preco;preco_comparacao;estoque;status;tags";
    const lines = visible.map((p) =>
      [p.title || p.name, p.slug, moneyInput(p.price), moneyInput(p.previous_price), String(p.stock), catalogStatus(p), (p.catalog?.tags ?? []).join(",")]
        .map((v) => `"${v.replace(/"/g, '""')}"`)
        .join(";"),
    );
    downloadText("produtos.csv", [header, ...lines].join("\n"));
    toast.success(`${visible.length} produto(s) exportado(s).`);
  }

  async function archive(id: string, status: CatalogStatus) {
    if (!products.some((x) => x.id === id)) return;
    await run(
      () => bulk({ data: { store_id: storeId, ids: [id], price_percent: null, stock: null, stock_add: null, active: status === "active", catalog_status: status } }),
      status === "active" ? "Produto ativado." : status === "archived" ? "Produto arquivado." : "Produto movido para rascunho.",
    );
  }

  if (editing) {
    return (
      <CatalogProductEditor
        id={editing}
        storeId={storeId}
        collections={collections}
        customPage={customPage}
        onClose={() => setEditing(null)}
        onSaved={async () => {
          await onChanged();
        }}
        onDeleted={async () => {
          setEditing(null);
          await onChanged();
        }}
      />
    );
  }

  return (
    <div className="space-y-4" onClick={() => menuFor && setMenuFor(null)}>
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-extrabold tracking-tight">Produtos</h1>
          <p className="text-[13px] text-muted-foreground">Gerencie os produtos da sua loja virtual</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={exportCsv} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-[12.5px] font-bold">
            <Download size={15} /> Exportar
          </button>
          <button type="button" onClick={() => setShowImport(true)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-[12.5px] font-bold">
            <FileUp size={15} /> Importar
          </button>
          <button type="button" onClick={() => setShowNew(true)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-[12.5px] font-extrabold text-primary-foreground">
            <Plus size={15} /> Novo Produto
          </button>
        </div>
      </div>

      {/* Abas */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border">
        <div className="flex gap-1">
          {(Object.keys(TAB_LABEL) as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`-mb-px border-b-2 px-3 py-2 text-[13px] font-semibold ${tab === t ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            >
              {TAB_LABEL[t]} <span className="ml-0.5 text-[11px] text-muted-foreground">{counts[t]}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 pb-2">
          <label className="relative">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar produtos..." className={`${inputCls} h-9 w-52 pl-8`} aria-label="Buscar produtos" />
          </label>
          <select value={collectionFilter} onChange={(e) => setCollectionFilter(e.target.value)} className={`${inputCls} h-9 w-auto`} aria-label="Filtrar por coleção">
            <option value="">Coleção</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
          <select value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} className={`${inputCls} h-9 w-auto`} aria-label="Filtrar por tag">
            <option value="">Tag</option>
            {allTags.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className={`${inputCls} h-9 w-auto`} aria-label="Ordenar">
            <option value="default">Ordenar</option>
            <option value="name">Nome A–Z</option>
            <option value="price_asc">Menor preço</option>
            <option value="price_desc">Maior preço</option>
          </select>
        </div>
      </div>

      {/* Ações em massa */}
      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/40 bg-surface p-3 text-[12.5px]">
          <p className="font-extrabold">{selected.length} selecionado(s)</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => bulk({ data: { store_id: storeId, ids: selected, price_percent: null, stock: null, stock_add: null, active: true } }), "Produtos ativados.").then(() => setSelected([]))}
            className="rounded-full border border-border px-3 py-1.5 font-bold"
          >
            Ativar
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => bulk({ data: { store_id: storeId, ids: selected, price_percent: null, stock: null, stock_add: null, active: false } }), "Produtos desativados.").then(() => setSelected([]))}
            className="rounded-full border border-border px-3 py-1.5 font-bold"
          >
            Desativar
          </button>
          <button type="button" onClick={() => setSelected([])} className="ml-auto text-muted-foreground" aria-label="Limpar seleção"><X size={15} /></button>
        </div>
      )}

      {/* Tabela */}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-border text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              <th className="w-10 p-3">
                <input type="checkbox" aria-label="Selecionar todos" checked={allSelected} onChange={() => setSelected(allSelected ? [] : visible.map((p) => p.id))} />
              </th>
              <th className="p-3">Produto</th>
              <th className="hidden p-3 sm:table-cell">Status</th>
              <th className="hidden p-3 md:table-cell">Estoque</th>
              <th className="p-3 text-right">Preço</th>
              <th className="w-12 p-3" />
            </tr>
          </thead>
          <tbody>
            {visible.map((p) => {
              const status = catalogStatus(p);
              const thumb = p.media?.find((m) => m.type !== "video") ?? p.media?.[0];
              return (
                <tr key={p.id} className="border-b border-border align-middle last:border-0 hover:bg-surface/60">
                  <td className="p-3">
                    <input
                      type="checkbox"
                      aria-label={`Selecionar ${p.name}`}
                      checked={selected.includes(p.id)}
                      onChange={() => setSelected((s) => (s.includes(p.id) ? s.filter((x) => x !== p.id) : [...s, p.id]))}
                    />
                  </td>
                  <td className="p-3">
                    <button type="button" onClick={() => setEditing(p.id)} className="flex min-w-0 items-center gap-3 text-left">
                      <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-surface">
                        {thumb ? <img src={thumb.type === "video" ? (thumb.poster ?? "") : thumb.url} alt="" className="size-full object-cover" /> : <Layers size={16} className="text-muted-foreground" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] font-bold">{p.title || p.name}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">/produto/{p.slug}</span>
                      </span>
                    </button>
                  </td>
                  <td className="hidden p-3 sm:table-cell">
                    <span
                      className={`inline-block rounded-full px-2.5 py-1 text-[10.5px] font-extrabold uppercase ${
                        status === "active" ? "bg-success-soft text-success" : status === "draft" ? "bg-surface-strong text-muted-foreground" : "bg-foreground/80 text-background"
                      }`}
                    >
                      {STATUS_LABEL[status]}
                    </span>
                  </td>
                  <td className="hidden p-3 text-[12.5px] text-muted-foreground md:table-cell">
                    {p.catalog?.stock_tracked ? `${p.stock} em estoque` : "Estoque não monitorado"}
                  </td>
                  <td className="p-3 text-right text-[13.5px] font-extrabold">{brl(p.price)}</td>
                  <td className="relative p-3" onClick={(e) => e.stopPropagation()}>
                    <button type="button" aria-label={`Ações de ${p.name}`} onClick={() => setMenuFor(menuFor === p.id ? null : p.id)} className="grid size-8 place-items-center rounded-md hover:bg-surface">
                      <MoreHorizontal size={16} />
                    </button>
                    {menuFor === p.id && (
                      <div className="absolute right-3 top-11 z-20 w-48 overflow-hidden rounded-xl border border-border bg-card py-1 shadow-lg">
                        <MenuItem icon={Pencil} label="Editar" onClick={() => { setMenuFor(null); setEditing(p.id); }} />
                        <MenuItem icon={ExternalLink} label="Ver na loja" onClick={() => window.open(`/produto/${p.slug}`, "_blank")} />
                        <MenuItem icon={Copy} label="Duplicar" onClick={() => { setMenuFor(null); void run(() => clone({ data: { id: p.id, store_id: storeId } }), "Produto duplicado (rascunho)."); }} />
                        {status === "archived" ? (
                          <MenuItem icon={Check} label="Desarquivar" onClick={() => { setMenuFor(null); void archive(p.id, "active"); }} />
                        ) : (
                          <MenuItem icon={ArrowUpDown} label="Arquivar" onClick={() => { setMenuFor(null); void archive(p.id, "archived"); }} />
                        )}
                        <MenuItem
                          icon={Trash2}
                          label="Excluir"
                          danger
                          onClick={() => {
                            setMenuFor(null);
                            if (confirm(`Excluir "${p.name}"? Essa ação não pode ser desfeita.`)) void run(() => remove({ data: { id: p.id, store_id: storeId } }), "Produto excluído.");
                          }}
                        />
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
            {visible.length === 0 && (
              <tr>
                <td colSpan={6} className="p-10 text-center text-[13px] text-muted-foreground">
                  Nenhum produto encontrado neste filtro.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showNew && (
        <NewProductDialog
          busy={busy}
          stores={stores}
          onClose={() => setShowNew(false)}
          onCreate={async (name, price, stock) => {
            const r = await run(() => create({ data: { name, price, stock, store_id: storeId } }), "Produto criado como rascunho. Complete os dados e ative.");
            if (r && r.ok && "id" in r) {
              setShowNew(false);
              setEditing(r.id as string);
            }
          }}
        />
      )}
      {showImport && <ImportDialog busy={busy} onClose={() => setShowImport(false)} onImport={async (rows) => {
        setBusy(true);
        try {
          const result = await importProducts({ data: { store_id: storeId, rows: rows.map(row => row.values) } });
          toast.success(`${result.created} produto(s) importado(s) como rascunho.${result.skipped ? ` ${result.skipped} já cadastrado(s), sem alterações.` : ""}`);
          setShowImport(false);
          await onChanged();
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Não foi possível importar os produtos.");
        } finally {
          setBusy(false);
        }
      }} />}
    </div>
  );
}

function MenuItem({ icon: Icon, label, onClick, danger }: { icon: typeof Pencil; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={`flex w-full items-center gap-2 px-3.5 py-2 text-left text-[12.5px] font-semibold hover:bg-surface ${danger ? "text-destructive" : ""}`}>
      <Icon size={14} /> {label}
    </button>
  );
}

function NewProductDialog({
  busy,
  stores,
  onClose,
  onCreate,
}: {
  busy: boolean;
  stores: StoreChoice[];
  onClose: () => void;
  onCreate: (name: string, price: number, stock: number, storeId: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [storeId, setStoreId] = useState(stores[0]?.id ?? "");
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/40 p-4" onClick={onClose}>
      <form
        className="w-full max-w-md space-y-3 rounded-2xl bg-card p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          void onCreate(name.trim(), parseMoney(price), Math.round(parseMoney(stock)), storeId);
        }}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-extrabold">Novo produto</h2>
          <button type="button" onClick={onClose} aria-label="Fechar"><X size={18} /></button>
        </div>
        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold text-muted-foreground">Nome do produto</span>
          <input required value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="Ex.: Extratora Portátil" />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-muted-foreground">Preço</span>
            <input required inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} placeholder="137,00" />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-muted-foreground">Estoque</span>
            <input required inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value)} className={inputCls} placeholder="100" />
          </label>
        </div>
        {stores.length > 1 && (
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-muted-foreground">Loja</span>
            <select value={storeId} onChange={(e) => setStoreId(e.target.value)} className={inputCls}>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </label>
        )}
        <p className="text-[11.5px] text-muted-foreground">O produto nasce como rascunho (fora da loja). Complete as informações e ative quando estiver pronto.</p>
        <button type="submit" disabled={busy} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-[13px] font-extrabold text-primary-foreground disabled:opacity-60">
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} Criar produto
        </button>
      </form>
    </div>
  );
}

function ImportDialog({ busy, onClose, onImport }: { busy: boolean; onClose: () => void; onImport: (rows: ProductCsvRow[]) => Promise<void> }) {
  const [rows, setRows] = useState<ProductCsvRow[] | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  async function pick(file?: File) {
    if (!file || busy) return;
    setRows(null);
    setErrors([]);
    if (file.size > PRODUCT_CSV_MAX_BYTES) {
      toast.error("CSV maior que 2 MB.");
      return;
    }
    try {
      const parsed = parseProductCsv(await file.text());
      setRows(parsed.rows);
      setErrors(parsed.errors);
    } catch {
      toast.error("Não foi possível ler o arquivo CSV.");
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md space-y-3 rounded-2xl bg-card p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-extrabold">Importar produtos por CSV</h2>
          <button type="button" onClick={onClose} aria-label="Fechar"><X size={18} /></button>
        </div>
        <p className="text-[12px] text-muted-foreground">
          Use as colunas <b>nome;preco;estoque</b>. Também aceitamos imagens, descrições e variações do CSV completo, incluindo textos com quebras de linha entre aspas. Até 200 produtos por lote, sempre como <b>rascunho</b> (fora da loja). Produtos já cadastrados não são alterados.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => downloadText("modelo-produtos.csv", "nome;preco;estoque\nExemplo de produto;99,90;50")} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-[12px] font-bold">
            <Download size={13} /> Baixar modelo
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-[12px] font-bold">
            <FileUp size={13} /> Selecionar CSV
            <input type="file" hidden disabled={busy} accept=".csv,text/csv" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void pick(f); }} />
          </label>
        </div>
        {rows && (
          <div className="space-y-2 rounded-lg bg-surface p-3 text-[12.5px]">
            <p>
              <b>{rows.length}</b> produto(s) identificado(s){errors.length ? <> · <span className="text-destructive">{errors.length} erro(s) para corrigir</span></> : null}
            </p>
            {errors.length > 0 && <ul role="alert" className="max-h-24 overflow-y-auto text-destructive">{errors.slice(0, 5).map(error => <li key={error}>{error}</li>)}{errors.length > 5 && <li>… e mais {errors.length - 5}</li>}</ul>}
            <ul className="max-h-40 space-y-1 overflow-y-auto text-[11.5px] text-muted-foreground">
              {rows.slice(0, 20).map((r, i) => (
                <li key={i} className="truncate">• {r.name} — {brl(r.price)}</li>
              ))}
              {rows.length > 20 && <li>… e mais {rows.length - 20}</li>}
            </ul>
            <button
              type="button"
              disabled={busy || rows.length === 0 || errors.length > 0}
              onClick={() => void onImport(rows)}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-[12.5px] font-extrabold text-primary-foreground disabled:opacity-60"
            >
              {busy ? <Loader2 size={14} className="animate-spin" /> : null} Confirmar importação ({rows.length})
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

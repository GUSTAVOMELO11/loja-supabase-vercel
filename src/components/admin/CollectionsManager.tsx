import { useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Eye, EyeOff, FolderOpen, Image as ImageIcon, Loader2, Pencil, Plus, Save, Search, SlidersHorizontal, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { HomeCollection, HomeSettings } from "@/lib/product-types";
import { collectionPageSize, MAX_COLLECTION_PAGE_SIZE } from "@/lib/collection-page";
import { CollectionFiltersEditor } from './CollectionFiltersEditor';

export type CollectionProduct = { id: string; slug: string; title: string; image?: string | null };

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function newId() {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function CollectionsManager({
  home,
  setHome,
  products,
  uploadImage,
  storeId,
}: {
  home: HomeSettings;
  setHome: (patch: Partial<HomeSettings>) => void;
  products: CollectionProduct[];
  uploadImage: (apply: (url: string) => void, file?: File) => Promise<void>;
  storeId?: string | undefined;
}) {
  const collections = home.collections ?? [];
  const [editing, setEditing] = useState<HomeCollection | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const update = (next: HomeCollection[]) => setHome({ collections: next });
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= collections.length) return;
    const next = [...collections];
    const first = next[i], second = next[j];
    if (!first || !second) return;
    [next[i], next[j]] = [second, first];
    update(next);
  };
  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };
  const openEdit = (c: HomeCollection) => {
    setEditing(c);
    setDialogOpen(true);
  };
  const remove = (c: HomeCollection) => {
    if (window.confirm(`Excluir a coleção "${c.title}"? Os produtos e pedidos não são afetados.`)) {
      setHome({ collections: collections.filter((x) => x.id !== c.id), ...(home.sections ? {sections: home.sections.map(section => ({...section, collection_id: section.collection_id === c.id ? '' : section.collection_id, cards: section.cards.filter(card => card.collection_id !== c.id)}))} : {}) });
      toast.success(`Coleção "${c.title}" removida. Publique para aplicar na loja.`);
    }
  };
  const save = (c: HomeCollection) => {
    const exists = collections.some((x) => x.id === c.id);
    update(exists ? collections.map((x) => (x.id === c.id ? c : x)) : [...collections, c]);
    setDialogOpen(false);
    toast.success(exists ? "Coleção atualizada. Publique para aplicar na loja." : "Coleção criada. Publique para aplicar na loja.");
  };

  if (filtersOpen) return <CollectionFiltersEditor home={home} storeId={storeId} onClose={() => setFiltersOpen(false)} onSave={collection_filters => {
    setHome({ collection_filters });
    setFiltersOpen(false);
    toast.success('Filtros atualizados. Publique para aplicar em todas as coleções.');
  }} />;

  if (dialogOpen) return (
    <CollectionFormPage
      key={editing?.id ?? "new"}
      initial={editing}
      products={products}
      uploadImage={uploadImage}
      onClose={() => setDialogOpen(false)}
      onSave={save}
    />
  );

  return (
    <div className="mx-auto w-full max-w-[1180px] overflow-y-auto px-3 py-5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">Coleções</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">Organize seus produtos em coleções</p>
        </div>
        <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => setFiltersOpen(true)}><SlidersHorizontal size={16} />Filtros de coleções</Button>
        <Button type="button" className="bg-success text-success-foreground hover:bg-success/90" onClick={openCreate}>
          <Plus size={16} />
          Criar coleção
        </Button>
        </div>
      </div>

      {collections.length === 0 ? (
        <div className="mt-5 grid place-items-center rounded-xl border border-border bg-card px-6 py-20 text-center">
          <div className="grid size-14 place-items-center rounded-2xl bg-success-soft text-success">
            <FolderOpen size={26} />
          </div>
          <h2 className="mt-4 text-base font-bold">Nenhuma coleção</h2>
          <p className="mt-1 text-sm text-muted-foreground">Crie sua primeira coleção para organizar seus produtos.</p>
          <Button type="button" className="mt-5 bg-success text-success-foreground hover:bg-success/90" onClick={openCreate}>
            <Plus size={16} />
            Criar coleção
          </Button>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {collections.map((c, i) => (
            <article key={c.id} className={`overflow-hidden rounded-xl border border-border bg-card ${c.enabled ? "" : "opacity-60"}`}>
              <div className="grid aspect-[4/3] place-items-center bg-surface">
                {c.image ? (
                  <img src={c.image} alt={c.title} className="size-full object-cover" />
                ) : (
                  <ImageIcon size={32} className="text-muted-foreground/50" />
                )}
              </div>
              <div className="space-y-3 p-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="min-w-0 truncate text-sm font-semibold" title={c.title}>{c.title || "Sem nome"}</h2>
                  <span className="shrink-0 rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-success">
                    {c.product_ids.length} {c.product_ids.length === 1 ? "produto" : "produtos"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button type="button" variant="outline" size="sm" className="h-8 flex-1" onClick={() => openEdit(c)}>
                    <Pencil size={13} />
                    Editar
                  </Button>
                  <Button type="button" variant="outline" size="icon" className="size-8" aria-label="Subir coleção" disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp size={13} />
                  </Button>
                  <Button type="button" variant="outline" size="icon" className="size-8" aria-label="Descer coleção" disabled={i === collections.length - 1} onClick={() => move(i, 1)}>
                    <ArrowDown size={13} />
                  </Button>
                  <Button type="button" variant="outline" size="icon" className="size-8 text-destructive hover:text-destructive" aria-label={`Excluir ${c.title}`} onClick={() => remove(c)}>
                    <Trash2 size={13} />
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

    </div>
  );
}

function CollectionFormPage({
  initial,
  products,
  uploadImage,
  onClose,
  onSave,
}: {
  initial: HomeCollection | null;
  products: CollectionProduct[];
  uploadImage: (apply: (url: string) => void, file?: File) => Promise<void>;
  onClose: () => void;
  onSave: (c: HomeCollection) => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [image, setImage] = useState<string | null>(initial?.image ?? null);
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!initial?.slug);
  const [enabled, setEnabled] = useState(initial?.enabled ?? true);
  const [pageLayout, setPageLayout] = useState<HomeCollection['page_layout']>(initial?.page_layout);
  const [pageSize, setPageSize] = useState(String(collectionPageSize(initial ?? {})));
  const [pageSizeTouched, setPageSizeTouched] = useState(false);
  const [productIds, setProductIds] = useState<string[]>(initial?.product_ids ?? []);
  const [search, setSearch] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return term ? products.filter((p) => p.title.toLowerCase().includes(term)) : products;
  }, [products, search]);
  const selected = productIds.map((id) => byId.get(id)).filter((p): p is CollectionProduct => !!p);

  const toggleProduct = (id: string) =>
    setProductIds((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
  const moveProduct = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= productIds.length) return;
    const next = [...productIds];
    const first = next[i], second = next[j];
    if (!first || !second) return;
    [next[i], next[j]] = [second, first];
    setProductIds(next);
  };

  const submit = () => {
    const name = title.trim();
    if (!name) {
      toast.error("Informe o nome da coleção.");
      return;
    }
    const size = Number(pageSize);
    if (!Number.isInteger(size) || size < 1 || size > MAX_COLLECTION_PAGE_SIZE) {
      toast.error(`Escolha de 1 a ${MAX_COLLECTION_PAGE_SIZE} produtos por vez.`);
      return;
    }
    const next: HomeCollection = {
      ...initial,
      id: initial?.id ?? newId(),
      title: name,
      image: image ?? null,
      slug: (slugTouched ? slug : slugify(name)) || slugify(name),
      enabled,
      product_ids: productIds,
      ...(pageLayout ? { page_layout: pageLayout } : {}),
      ...(pageSizeTouched || initial?.page_size !== undefined ? { page_size: size } : {}),
    };
    const desc = description.trim();
    if (desc) next.description = desc;
    else delete next.description;
    if (initial?.icon) next.icon = initial.icon;
    onSave(next);
  };

  return (
    <form className="flex h-full w-full min-h-0 min-w-0 flex-col" onSubmit={(event) => { event.preventDefault(); if (!uploading) submit(); }}>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 lg:px-8">
          <header className="mb-7 flex min-w-0 items-center gap-3">
            <Button type="button" variant="outline" size="icon" aria-label="Voltar às coleções" title="Voltar às coleções" onClick={onClose}><ArrowLeft size={18} /></Button>
            <div className="min-w-0">
              <h1 className="text-xl font-bold sm:text-2xl">{initial ? "Editar coleção" : "Criar coleção"}</h1>
              <span className="text-xs text-muted-foreground">Coleções / {initial ? initial.title : "Nova coleção"}</span>
            </div>
          </header>
          <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1.65fr)_minmax(240px,1fr)]">
          <section aria-label="Informações e produtos" className="min-w-0 space-y-5">
          <h2 className="text-sm font-semibold">Informações da coleção</h2>
          <label className="block space-y-1 text-xs font-medium">
            <span>Nome da coleção</span>
            <input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (!slugTouched) setSlug(slugify(e.target.value));
              }}
              placeholder="Ex.: Sucessos de Venda"
              className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm"
            />
          </label>
          <label className="block space-y-1 text-xs font-medium">
            <span>Descrição</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Opcional — descreva a coleção"
              rows={4}
              className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
            />
          </label>
          <div className="space-y-2">
            <span className="block text-xs font-medium">Produtos da coleção</span>
            {selected.length > 0 && (
              <ul className="space-y-1 rounded-lg border border-border p-2">
                {selected.map((p, i) => (
                  <li key={p.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto_auto] items-center gap-1 rounded-md bg-surface px-2 py-2 text-xs sm:gap-2">
                    <ProductThumb product={p} />
                    <span className="min-w-0 flex-1 truncate font-medium">{p.title}</span>
                    <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Subir ${p.title}`} disabled={i === 0} onClick={() => moveProduct(productIds.indexOf(p.id), -1)}>
                      <ArrowUp size={12} />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Descer ${p.title}`} disabled={i === selected.length - 1} onClick={() => moveProduct(productIds.indexOf(p.id), 1)}>
                      <ArrowDown size={12} />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Remover ${p.title}`} onClick={() => toggleProduct(p.id)}>
                      <X size={12} />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Pesquisar produtos pelo nome"
                aria-label="Pesquisar produtos"
                className="h-11 w-full rounded-md border border-input bg-card pl-9 pr-3 text-sm"
              />
            </div>
            {products.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">Nenhum produto ativo cadastrado.</p>
            ) : (
              <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-border p-1.5">
                {filtered.map((p) => {
                  const checked = productIds.includes(p.id);
                  return (
                    <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1.5 text-[12px] hover:bg-surface">
                      <input type="checkbox" checked={checked} onChange={() => toggleProduct(p.id)} />
                      <ProductThumb product={p} />
                      <span className="min-w-0 flex-1 truncate">{p.title}</span>
                    </label>
                  );
                })}
                {filtered.length === 0 && <p className="px-2 py-3 text-center text-[11px] text-muted-foreground">Nenhum produto encontrado.</p>}
              </div>
            )}

          </div>

          </section>
          <aside aria-label="Capa e visibilidade" className="min-w-0 space-y-6 lg:border-l lg:border-border lg:pl-8">
            <h2 className="text-sm font-semibold">Capa e publicação</h2>
          <div className="space-y-1 text-xs font-medium">
            <span>Imagem de capa</span>
            <div className="mt-2">
              {image ? (
                <img src={image} alt="Capa da coleção" className="h-44 w-full rounded-md object-contain" />
              ) : (
                <div className="grid h-44 w-full place-items-center rounded-lg bg-surface text-[11px] text-muted-foreground">Sem imagem</div>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={uploading}
                  onClick={() => fileInput.current?.click()}
                >
                  {uploading ? <Loader2 size={14} className="animate-spin" /> : <ImageIcon size={14} />}
                  {image ? "Substituir" : "Enviar imagem"}
                </Button>
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  aria-label="Imagem de capa da coleção"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    setUploading(true);
                    try {
                      await uploadImage((url) => setImage(url), file);
                    } catch {
                      toast.error("Não foi possível enviar a imagem. Tente novamente.");
                    } finally {
                      setUploading(false);
                    }
                  }}
                />
                {image && (
                  <Button type="button" size="sm" variant="ghost" disabled={uploading} onClick={() => setImage(null)}>
                    Remover
                  </Button>
                )}
              </div>
            </div>
          </div>
          <label className="block space-y-1 text-xs font-medium">
            <span>URL da coleção (slug)</span>
            <input
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(slugify(e.target.value));
              }}
              placeholder="sucessos-de-venda"
              className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm"
            />
          </label>
          <div className="space-y-2 border-t border-border pt-5">
            <label className="block space-y-1 text-xs font-medium">
              <span>Exibição dos produtos na coleção</span>
              <select aria-label="Exibição dos produtos na coleção" value={pageLayout ?? 'grid'} onChange={e => setPageLayout(e.target.value as 'grid' | 'carousel')} className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm">
                <option value="grid">Um abaixo do outro (vertical)</option>
                <option value="carousel">Carrossel (lateral)</option>
              </select>
            </label>
            <p className="text-xs leading-relaxed text-muted-foreground">Escolha como os produtos aparecem na página desta coleção. O fundo e o visual dos cards acompanham a home.</p>
            <label className="block space-y-1 pt-2 text-xs font-medium">
              <span>Produtos por vez</span>
              <input aria-label="Produtos por vez" type="number" inputMode="numeric" min={1} max={MAX_COLLECTION_PAGE_SIZE} step={1} value={pageSize} onChange={e => { setPageSizeTouched(true); setPageSize(e.target.value); }} className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm" />
            </label>
            <p className="text-xs leading-relaxed text-muted-foreground">Esta quantidade aparece primeiro. Cada clique em “Ver mais” mostra o próximo grupo de produtos.</p>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-border pt-5">
            <label htmlFor="collection-visibility" className="flex min-w-0 items-center gap-2 text-sm font-medium">
              {enabled ? <Eye size={16} className="shrink-0 text-success" /> : <EyeOff size={16} className="shrink-0 text-muted-foreground" />}
              Visível na loja
            </label>
            <Switch id="collection-visibility" checked={enabled} onCheckedChange={setEnabled} className="shrink-0" />
          </div>
          </aside>
          </div>
        </div>
      </div>
      <footer className="shrink-0 border-t border-border bg-card px-4 py-3 sm:px-6">
        <div className="mx-auto flex w-full max-w-[1116px] items-center justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={uploading}>
            {uploading ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            Salvar coleção
          </Button>
        </div>
      </footer>
    </form>
  );
}

function ProductThumb({ product }: { product: CollectionProduct }) {
  return product.image ? (
    <img src={product.image} alt="" className="size-10 shrink-0 rounded-md object-cover" />
  ) : (
    <span className="grid size-10 shrink-0 place-items-center rounded-md bg-surface text-muted-foreground">
      <ImageIcon size={13} />
    </span>
  );
}

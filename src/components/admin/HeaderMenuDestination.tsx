import type { HomeCollection, MenuDrawerLink, StoreSettings } from "@/lib/product-types";

export function HeaderMenuDestination({
  link,
  pages = [],
  collections = [],
  onChange,
}: {
  link: MenuDrawerLink;
  pages?: StoreSettings["pages"];
  collections?: HomeCollection[] | undefined;
  onChange: (patch: Partial<MenuDrawerLink>) => void;
}) {
  const kind = link.page?.startsWith("collection:") ? "collection" : link.page ? "page" : "url";
  const chooseCollection = (id: string) => {
    const collection = collections.find((c) => `collection:${c.id}` === id);
    const previous = collections.find((c) => `collection:${c.id}` === link.page);
    onChange({
      page: id,
      ...(!link.label.trim() || link.label === "Novo item" || link.label === previous?.title
        ? { label: collection?.title ?? link.label }
        : {}),
    });
  };
  const cls = "h-8 w-full rounded border border-input bg-card text-xs";
  return (
    <>
      <select
        aria-label="Tipo de destino"
        value={kind}
        onChange={(e) => {
          if (e.target.value === "collection") {
            const first = collections[0];
            if (first) chooseCollection(`collection:${first.id}`);
          } else onChange({ page: e.target.value === "page" ? "home" : undefined });
        }}
        className={cls}
      >
        <option value="url">Inserir URL</option>
        <option value="page">Selecionar página da loja</option>
        <option value="collection" disabled={!collections.length}>
          Selecionar coleção
        </option>
      </select>
      {kind === "collection" ? (
        <select
          aria-label="Coleção do menu"
          value={link.page}
          onChange={(e) => chooseCollection(e.target.value)}
          className={cls}
        >
          {collections.map((c) => (
            <option key={c.id} value={`collection:${c.id}`}>
              {c.title}
            </option>
          ))}
        </select>
      ) : kind === "page" ? (
        <select
          aria-label="Página do menu"
          value={link.page}
          onChange={(e) => onChange({ page: e.target.value })}
          className={cls}
        >
          <option value="home">Página inicial</option>
          {pages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      ) : (
        <input
          aria-label="Destino do link"
          value={link.href}
          onChange={(e) => onChange({ href: e.target.value })}
          placeholder="/produto/... ou https://..."
          className="w-full rounded-md border border-input bg-card px-2 py-1.5 text-[12px]"
        />
      )}
    </>
  );
}

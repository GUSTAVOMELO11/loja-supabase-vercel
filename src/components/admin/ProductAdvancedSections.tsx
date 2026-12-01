import { Plus, Trash2 } from "lucide-react";

import { parseRatingInput } from "@/lib/product-types";
import { CouponPromoFields } from "@/components/admin/CouponPromoFields";
import { EconomyBannerFields } from "@/components/admin/EconomyBannerFields";
import { ExitOfferFields } from "@/components/admin/ExitOfferFields";
import { SheetBadgesFields } from "@/components/admin/SheetBadgesFields";
import { Field, Group, Order, btnCls, inputCls, move, num } from "@/components/admin/product-form-shared";
import type { Detail } from "@/components/admin/catalog/product-editor-types";

/**
 * Blocos avançados do produto (métricas, selos, popups, ofertas, IA, especificações e proteção).
 * Compartilhado entre o editor clássico e a nova central de catálogo — mesma configuração, mesmos dados.
 */
export function ProductAdvancedSections({
  d,
  set,
  price,
  previous,
}: {
  d: Detail;
  set: <K extends keyof Detail>(k: K, v: Detail[K]) => void;
  price: number;
  previous: number;
}) {
  const pixPct = d.sections?.pix_discount_percent;
  const ownPix = typeof pixPct === "number";
  const setPix = (v: number | undefined) => set("sections", { ...(d.sections ?? {}), pix_discount_percent: v });
  return (
    <>
      <Group title="Desconto no PIX deste produto">
        <label className="block space-y-1 text-[12px] font-semibold">
          <span>Porcentagem do PIX</span>
          <select className={inputCls} value={ownPix ? "own" : "store"} onChange={(e) => setPix(e.target.value === "own" ? (pixPct ?? 10) : undefined)}>
            <option value="store">Usar o desconto PIX padrão da loja</option>
            <option value="own">Definir uma porcentagem só para este produto</option>
          </select>
        </label>
        {ownPix && (
          <label className="mt-3 block space-y-1 text-[12px] font-semibold">
            <span>Desconto no PIX (%)</span>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={90}
                step={0.5}
                inputMode="decimal"
                aria-label="Desconto no PIX em porcentagem"
                className={`${inputCls} max-w-[120px]`}
                value={pixPct}
                onChange={(e) => { const n = Number(e.target.value.replace(",", ".")); setPix(Number.isFinite(n) ? Math.min(90, Math.max(0, n)) : 0); }}
              />
              <span className="text-[13px]">%</span>
            </div>
          </label>
        )}
        <p className="mt-2 text-[11.5px] text-muted-foreground">
          {ownPix
            ? price > 0 && (pixPct ?? 0) > 0
              ? <>No PIX: <b>{(Math.round(price * (100 - (pixPct ?? 0))) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</b>. Esse valor aparece na página do produto e é cobrado de verdade no checkout. Use 0 para não dar desconto neste produto.</>
              : "Sem desconto no PIX neste produto."
            : "Segue o desconto configurado em Pagamentos da loja."}
          {" "}O PIX precisa estar ativado na loja.
        </p>
      </Group>

      <Group title="Cabeçalho da página do produto">
        <label className="block space-y-1 text-[12px] font-semibold">
          <span>Cabeçalho especial</span>
          <select className={inputCls} value={d.display?.header_mode ?? "inherit"} onChange={(e) => set("display", { ...(d.display ?? {}), header_mode: e.target.value as "inherit" | "enabled" | "disabled" })}>
            <option value="inherit">Herdar configuração da loja</option>
            <option value="enabled">Ativar neste produto</option>
            <option value="disabled">Desativar neste produto</option>
          </select>
        </label>
        <label className="mt-3 block space-y-1 text-[12px] font-semibold">
          <span>Texto da barra de pesquisa</span>
          <input className={inputCls} maxLength={160} placeholder={d.name} value={d.display?.header_search_text ?? ""} onChange={(e) => set("display", { ...(d.display ?? {}), header_search_text: e.target.value })} />
        </label>
      </Group>

      <Group title="Faixa de economia">
        <EconomyBannerFields value={d.sections?.economy_banner} price={price} previous={previous} onChange={(v) => set("sections", { ...(d.sections ?? {}), economy_banner: v })} />
      </Group>

      <Group title="Textos e métricas exibidas">
        <p className="text-[11.5px] text-muted-foreground">
          Controla o que aparece na página do produto e no popup de compra. Em <b>Automático</b>, usamos os números reais do cadastro.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[12px] font-semibold">
            Nota de avaliação exibida (0 a 5)
            <input
              defaultValue={d.display?.rating != null ? String(d.display.rating).replace(".", ",") : ""}
              placeholder="4,8"
              onChange={(e) => set("display", { ...(d.display ?? {}), rating: e.target.value.trim() ? parseRatingInput(e.target.value) : null })}
              className={inputCls}
            />
          </label>
          <label className="text-[12px] font-semibold">
            Fonte da avaliação
            <select
              value={d.display?.rating_source ?? "auto"}
              onChange={(e) => set("display", { ...(d.display ?? {}), rating_source: e.target.value as "auto" | "manual" })}
              className={inputCls}
            >
              <option value="auto">Automática (média das avaliações)</option>
              <option value="manual">Manual</option>
            </select>
          </label>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <label className="text-[12px] font-semibold">
            Nº de avaliações
            <input
              defaultValue={d.display?.reviews_count != null ? String(d.display.reviews_count) : ""}
              placeholder="722"
              onChange={(e) => set("display", { ...(d.display ?? {}), reviews_count: e.target.value.trim() ? Math.max(0, Math.round(num(e.target.value))) : null })}
              className={inputCls}
            />
          </label>
          <label className="text-[12px] font-semibold">
            Texto de avaliações
            <input
              value={d.display?.reviews_label ?? ""}
              placeholder="avaliações"
              onChange={(e) => set("display", { ...(d.display ?? {}), reviews_label: e.target.value })}
              className={inputCls}
            />
          </label>
          <label className="text-[12px] font-semibold">
            Fonte
            <select
              value={d.display?.reviews_source ?? "auto"}
              onChange={(e) => set("display", { ...(d.display ?? {}), reviews_source: e.target.value as "auto" | "manual" })}
              className={inputCls}
            >
              <option value="auto">Automático</option>
              <option value="manual">Manual</option>
            </select>
          </label>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <label className="text-[12px] font-semibold">
            Nº de vendidos
            <input
              defaultValue={d.display?.sold_count != null ? String(d.display.sold_count) : ""}
              placeholder="6065"
              onChange={(e) => set("display", { ...(d.display ?? {}), sold_count: e.target.value.trim() ? Math.max(0, Math.round(num(e.target.value))) : null })}
              className={inputCls}
            />
          </label>
          <label className="text-[12px] font-semibold">
            Texto de vendidos
            <input
              value={d.display?.sold_label ?? ""}
              placeholder="vendidos"
              onChange={(e) => set("display", { ...(d.display ?? {}), sold_label: e.target.value })}
              className={inputCls}
            />
          </label>
          <label className="text-[12px] font-semibold">
            Fonte
            <select
              value={d.display?.sold_source ?? "auto"}
              onChange={(e) => set("display", { ...(d.display ?? {}), sold_source: e.target.value as "auto" | "manual" })}
              className={inputCls}
            >
              <option value="auto">Automático</option>
              <option value="manual">Manual</option>
            </select>
          </label>
        </div>
      </Group>

      <Group title="Selos promocionais">
        <label className="flex items-center gap-2 text-[13px] font-semibold">
          <input
            type="checkbox"
            checked={d.display?.badge1_show ?? true}
            onChange={(e) => set("display", { ...(d.display ?? {}), badge1_show: e.target.checked })}
          />
          Exibir selo promocional 1
        </label>
        <input
          value={d.display?.badge1_text ?? d.offer?.badge ?? ""}
          placeholder="OFERTA DE LANÇAMENTO"
          onChange={(e) => set("display", { ...(d.display ?? {}), badge1_text: e.target.value })}
          className={inputCls}
        />
        <label className="flex items-center gap-2 text-[13px] font-semibold">
          <input
            type="checkbox"
            checked={d.display?.badge2_show ?? true}
            onChange={(e) => set("display", { ...(d.display ?? {}), badge2_show: e.target.checked })}
          />
          Exibir selo promocional 2
        </label>
        <input
          value={d.display?.badge2_text ?? d.offer?.highlight ?? ""}
          placeholder="SOMENTE HOJE"
          onChange={(e) => set("display", { ...(d.display ?? {}), badge2_text: e.target.value })}
          className={inputCls}
        />
        <SheetBadgesFields display={d.display ?? {}} pageBadge1={d.display?.badge1_show === false ? "" : (d.display?.badge1_text ?? d.offer?.badge ?? "")} pageBadge2={d.display?.badge2_show === false ? "" : (d.display?.badge2_text ?? d.offer?.highlight ?? "")} onChange={(v) => set("display", v)} inputCls={inputCls} />

        <label className="flex items-center gap-2 text-[13px] font-semibold">
          <input
            type="checkbox"
            checked={d.display?.wa_seal_show ?? false}
            onChange={(e) => set("display", { ...(d.display ?? {}), wa_seal_show: e.target.checked })}
          />
          Exibir selo WhatsApp
        </label>
        {(d.display?.wa_seal_show ?? false) && (
          <>
            <label className="text-[12px] font-semibold">
              Texto do selo
              <input
                value={d.display?.wa_seal_text ?? ""}
                placeholder="Atendimento via WhatsApp"
                onChange={(e) => set("display", { ...(d.display ?? {}), wa_seal_text: e.target.value })}
                className={inputCls}
              />
            </label>
            <label className="flex items-center gap-2 text-[13px] font-semibold">
              <input
                type="checkbox"
                checked={d.display?.wa_seal_clickable ?? false}
                onChange={(e) => set("display", { ...(d.display ?? {}), wa_seal_clickable: e.target.checked })}
              />
              Tornar selo clicável
            </label>
            <label className="flex items-center gap-2 text-[13px] font-semibold">
              <input
                type="checkbox"
                checked={d.display?.wa_seal_pulse ?? false}
                onChange={(e) => set("display", { ...(d.display ?? {}), wa_seal_pulse: e.target.checked })}
              />
              Ativar efeito pulsante
            </label>
            {(d.display?.wa_seal_clickable ?? false) && (
              <>
                <label className="text-[12px] font-semibold">
                  Número do WhatsApp
                  <input
                    value={d.display?.wa_seal_number ?? ""}
                    placeholder="5591999999999"
                    inputMode="tel"
                    onChange={(e) => set("display", { ...(d.display ?? {}), wa_seal_number: e.target.value })}
                    className={inputCls}
                  />
                </label>
                <label className="text-[12px] font-semibold">
                  Mensagem inicial (opcional)
                  <input
                    value={d.display?.wa_seal_message ?? ""}
                    placeholder="Olá, gostaria de tirar uma dúvida sobre o produto."
                    onChange={(e) => set("display", { ...(d.display ?? {}), wa_seal_message: e.target.value })}
                    className={inputCls}
                  />
                </label>
              </>
            )}
          </>
        )}
      </Group>

      <Group title="Seção de avaliações dos clientes">
        <p className="text-[11.5px] text-muted-foreground">
          Só muda o que aparece no topo da seção. As avaliações cadastradas não são alteradas.
        </p>
        <label className="text-[12px] font-semibold">
          Título da seção de avaliações
          <input
            value={d.display?.rs_title ?? ""}
            placeholder="Avaliações dos clientes"
            onChange={(e) => set("display", { ...(d.display ?? {}), rs_title: e.target.value })}
            className={inputCls}
          />
        </label>
        {(() => {
          const ds = d.display ?? {};
          const cSrc = ds.rs_count_source ?? ds.rs_source ?? "auto";
          const rSrc = ds.rs_rating_source ?? ds.rs_source ?? "auto";
          const sel = (v: string, k: "rs_count_source" | "rs_rating_source") => (
            <select value={v} onChange={(e) => set("display", { ...ds, [k]: e.target.value as "auto" | "manual" })} className={inputCls}>
              <option value="auto">Automática (avaliações reais)</option>
              <option value="manual">Manual</option>
            </select>
          );
          return (
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[12px] font-semibold">
                Nota média
                {sel(rSrc, "rs_rating_source")}
                {rSrc === "manual" && (
                  <input
                    defaultValue={ds.rs_rating != null ? String(ds.rs_rating).replace(".", ",") : ""}
                    placeholder="4,8"
                    onChange={(e) => set("display", { ...(d.display ?? {}), rs_rating: e.target.value.trim() ? parseRatingInput(e.target.value) : null })}
                    className={inputCls}
                  />
                )}
              </label>
              <label className="text-[12px] font-semibold">
                Quantidade exibida
                {sel(cSrc, "rs_count_source")}
                {cSrc === "manual" && (
                  <input
                    inputMode="numeric"
                    defaultValue={ds.rs_count != null ? String(ds.rs_count) : ""}
                    placeholder="17800"
                    onChange={(e) => set("display", { ...(d.display ?? {}), rs_count: e.target.value.trim() ? Math.max(0, Math.round(Number(e.target.value.replace(/\D+/g, "")) || 0)) : null })}
                    className={inputCls}
                  />
                )}
              </label>
              <label className="text-[12px] font-semibold">
                Nota máxima exibida
                <input
                  value={ds.rs_max ?? ""}
                  placeholder="5"
                  onChange={(e) => set("display", { ...(d.display ?? {}), rs_max: e.target.value })}
                  className={inputCls}
                />
              </label>
            </div>
          );
        })()}
        <p className="text-[11px] text-muted-foreground">Ex.: 17800 aparece como "17,8 mil". "Vendidos" não entra nessa conta.</p>
      </Group>

      <Group title="Cupom / aviso promocional">
        <CouponPromoFields value={d.sections.coupon_promo} onChange={(v) => set("sections", { ...d.sections, coupon_promo: v })} />
      </Group>

      <Group title="Popup de notificações">
        <select value={d.sections.popup_mode ?? "store"} onChange={(e) => set("sections", { ...d.sections, popup_mode: e.target.value as "store" | "on" | "off" })} className="h-10 w-full rounded-lg border border-input bg-card px-3 text-[13px]">
          <option value="store">Usar configuração da loja</option>
          <option value="on">Ativar neste produto</option>
          <option value="off">Desativar neste produto</option>
        </select>
      </Group>

      <Group title="Oferta de saída do checkout">
        <select value={d.sections.exit_offer_mode ?? "store"} onChange={(e) => set("sections", { ...d.sections, exit_offer_mode: e.target.value as "store" | "on" | "off" })} className="h-10 w-full rounded-lg border border-input bg-card px-3 text-[13px]">
          <option value="store">Usar configuração da loja</option>
          <option value="on">Ativar neste produto (configuração própria)</option>
          <option value="off">Desativar neste produto</option>
        </select>
        {d.sections.exit_offer_mode === "on" && <ExitOfferFields product value={d.sections.exit_offer} onChange={(v) => set("sections", { ...d.sections, exit_offer: v })} />}
      </Group>

      <Group title="Pop-up de saída da página do produto">
        <select value={d.sections.product_exit_offer_mode ?? "store"} onChange={(e) => set("sections", { ...d.sections, product_exit_offer_mode: e.target.value as "store" | "on" | "off" })} className="h-10 w-full rounded-lg border border-input bg-card px-3 text-[13px]">
          <option value="store">Usar configuração da loja</option>
          <option value="on">Ativar apenas neste produto (configuração própria)</option>
          <option value="off">Desativar neste produto</option>
        </select>
        {d.sections.product_exit_offer_mode === "on" && <ExitOfferFields product value={d.sections.product_exit_offer} onChange={(v) => set("sections", { ...d.sections, product_exit_offer: v })} />}
      </Group>

      <Group title="Perguntas sobre o produto / IA">
        <label className="flex items-center gap-2 text-[12.5px] font-semibold">
          <input type="checkbox" checked={d.sections.qa_enabled !== false} onChange={(e) => set("sections", { ...d.sections, qa_enabled: e.target.checked })} />
          {d.sections.qa_enabled !== false ? "Exibir Perguntas sobre o produto: Ativado" : "Exibir Perguntas sobre o produto: Desativado (a seção não aparece)"}
        </label>
        <Field numeric={false} label="Título da seção" value={d.sections.qa_title ?? ""} onChange={(v) => set("sections", { ...d.sections, qa_title: v })} />
        <Field numeric={false} label="Subtítulo" value={d.sections.qa_subtitle ?? ""} onChange={(v) => set("sections", { ...d.sections, qa_subtitle: v })} />
        <Field numeric={false} label="Texto de exemplo do campo" value={d.sections.qa_placeholder ?? ""} onChange={(v) => set("sections", { ...d.sections, qa_placeholder: v })} />
        <span className="text-[11px] font-semibold text-muted-foreground">Informações adicionais para a IA (só fatos verdadeiros)</span>
        <textarea rows={4} value={d.sections.qa_ai_info ?? ""} placeholder="Ex.: Pode ser usado em piso frio, madeira e carpete baixo." onChange={(e) => set("sections", { ...d.sections, qa_ai_info: e.target.value })} className={inputCls} />
      </Group>

      <Group title="Sobre o produto">
        <Field numeric={false} label="Título da seção" value={d.sections.about_title ?? ""} onChange={(v) => set("sections", { ...d.sections, about_title: v })} />
        {d.specs.map((s, i) => (
          <div key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] gap-2">
            <input value={s.label} placeholder="Título (ex.: Estrutura)" onChange={(e) => set("specs", d.specs.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)))} className={inputCls} />
            <input value={s.value} placeholder="Valor" onChange={(e) => set("specs", d.specs.map((x, k) => (k === i ? { ...x, value: e.target.value } : x)))} className={inputCls} />
            <Order onUp={() => set("specs", move(d.specs, i, -1))} onDown={() => set("specs", move(d.specs, i, 1))} onRemove={() => set("specs", d.specs.filter((_, k) => k !== i))} />
          </div>
        ))}
        <button type="button" onClick={() => set("specs", [...d.specs, { label: "", value: "" }])} className={btnCls}>
          <Plus size={13} /> Adicionar linha
        </button>
        <Field numeric={false} label="Garantia" value={d.warranty ?? ""} onChange={(v) => set("warranty", v)} />
      </Group>

      <Group title="Proteção do cliente">
        <Field numeric={false} label="Título" value={d.protection.title ?? ""} onChange={(v) => set("protection", { ...d.protection, title: v })} />
        <Field numeric={false} label="Subtítulo" value={d.protection.subtitle ?? ""} onChange={(v) => set("protection", { ...d.protection, subtitle: v })} />
        {(d.protection.items ?? []).map((item, i) => (
          <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <input value={item} onChange={(e) => set("protection", { ...d.protection, items: (d.protection.items ?? []).map((x, k) => k === i ? e.target.value : x) })} className={inputCls} />
            <button type="button" aria-label="Remover item" onClick={() => set("protection", { ...d.protection, items: (d.protection.items ?? []).filter((_, k) => k !== i) })} className="text-destructive"><Trash2 size={14} /></button>
          </div>
        ))}
        <button type="button" onClick={() => set("protection", { ...d.protection, items: [...(d.protection.items ?? []), ""] })} className={btnCls}><Plus size={13} /> Adicionar item</button>
      </Group>
    </>
  );
}

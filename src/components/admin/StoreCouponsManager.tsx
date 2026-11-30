import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { deleteStoreCoupon, listStoreCoupons, saveStoreCoupon } from "@/lib/coupons.functions";
import { normalizeCouponCode } from "@/lib/coupons";
import { brl, parseMoney } from "@/lib/format";

type Form = { id?: string; code: string; type: "percent" | "fixed"; value: string; min: string; maxUses: string; once: boolean; starts: string; expires: string; active: boolean };
const EMPTY: Form = { code: "", type: "percent", value: "", min: "", maxUses: "", once: false, starts: "", expires: "", active: true };
const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
const toIso = (local: string) => (local ? new Date(local).toISOString() : null);

/** Cadastro real de cupons da loja escolhida. Salva na hora (não depende de publicar a aparência). */
export function StoreCouponsManager({ storeId }: { storeId: string }) {
  const qc = useQueryClient();
  const listFn = useServerFn(listStoreCoupons), saveFn = useServerFn(saveStoreCoupon), deleteFn = useServerFn(deleteStoreCoupon);
  const key = ["store-coupons", storeId];
  const { data: coupons = [], isLoading } = useQuery({ queryKey: key, queryFn: () => listFn({ data: { store_id: storeId } }) });
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<Form>) => setForm(f => (f ? { ...f, ...p } : f));

  async function save() {
    if (!form) return;
    const value = parseMoney(form.value);
    if (!(value > 0)) { toast.error("Informe o valor do desconto."); return; }
    setBusy(true);
    try {
      const res = await saveFn({ data: {
        store_id: storeId, ...(form.id ? { id: form.id } : {}), code: form.code, discount_type: form.type, discount_value: value,
        min_subtotal: parseMoney(form.min) || 0, max_uses: form.maxUses ? Math.max(1, Math.floor(Number(form.maxUses))) : null,
        once_per_customer: form.once, starts_at: toIso(form.starts), expires_at: toIso(form.expires), active: form.active,
      } });
      if (!res.ok) { toast.error(res.error); return; }
      toast.success("Cupom salvo.");
      setForm(null);
      await qc.invalidateQueries({ queryKey: key });
    } catch (e) { toast.error(e instanceof Error && e.message.length < 140 ? e.message : "Revise os campos do cupom."); }
    finally { setBusy(false); }
  }
  async function remove(id: string, code: string) {
    if (!window.confirm(`Excluir o cupom ${code}? Pedidos que já usaram continuam registrados.`)) return;
    const res = await deleteFn({ data: { store_id: storeId, id } });
    if (!res.ok) toast.error(res.error); else { toast.success("Cupom excluído."); await qc.invalidateQueries({ queryKey: key }); }
  }
  async function toggle(c: (typeof coupons)[number], active: boolean) {
    const res = await saveFn({ data: { store_id: storeId, id: c.id, code: c.code, discount_type: c.discount_type as "percent" | "fixed", discount_value: c.discount_value, min_subtotal: c.min_subtotal, max_uses: c.max_uses, once_per_customer: c.once_per_customer, starts_at: c.starts_at ? new Date(c.starts_at).toISOString() : null, expires_at: c.expires_at ? new Date(c.expires_at).toISOString() : null, active } });
    if (!res.ok) toast.error(res.error); else await qc.invalidateQueries({ queryKey: key });
  }

  const lbl = "block space-y-1 text-xs font-medium";
  return <div className="space-y-3">
    <div className="flex items-center justify-between gap-2">
      <div><h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Cupons da loja</h3><p className="text-[11px] text-muted-foreground">Salvos na hora. Valem no checkout novo.</p></div>
      {!form && <Button size="sm" variant="outline" onClick={() => setForm({ ...EMPTY })}><Plus size={14} /> Novo</Button>}
    </div>
    {form && <div className="space-y-3 rounded-md border border-border p-3">
      <label className={lbl}><span>Código</span><Input value={form.code} onChange={e => set({ code: normalizeCouponCode(e.target.value) })} placeholder="EX: BEMVINDA10" /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className={lbl}><span>Tipo</span><select value={form.type} onChange={e => set({ type: e.target.value as Form["type"] })} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"><option value="percent">Porcentagem</option><option value="fixed">Valor fixo (R$)</option></select></label>
        <label className={lbl}><span>{form.type === "percent" ? "Desconto (%)" : "Desconto (R$)"}</span><Input inputMode="decimal" value={form.value} onChange={e => set({ value: e.target.value })} placeholder={form.type === "percent" ? "10" : "20,00"} /></label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className={lbl}><span>Compra mínima (R$)</span><Input inputMode="decimal" value={form.min} onChange={e => set({ min: e.target.value })} placeholder="Opcional" /></label>
        <label className={lbl}><span>Limite de usos</span><Input inputMode="numeric" value={form.maxUses} onChange={e => set({ maxUses: e.target.value.replace(/\D/g, "") })} placeholder="Ilimitado" /></label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className={lbl}><span>Início</span><Input type="datetime-local" value={form.starts} onChange={e => set({ starts: e.target.value })} /></label>
        <label className={lbl}><span>Validade</span><Input type="datetime-local" value={form.expires} onChange={e => set({ expires: e.target.value })} /></label>
      </div>
      <div className="flex items-center justify-between text-xs"><span>Uma vez por cliente (CPF/e-mail)</span><Switch checked={form.once} onCheckedChange={v => set({ once: v })} aria-label="Uma vez por cliente" /></div>
      <div className="flex items-center justify-between text-xs"><span>Ativo</span><Switch checked={form.active} onCheckedChange={v => set({ active: v })} aria-label="Cupom ativo" /></div>
      <p className="text-[11px] text-muted-foreground">O desconto vale sobre os produtos (não sobre o frete) e não é somado a outro cupom. O desconto do Pix é calculado depois do cupom.</p>
      <div className="flex gap-2"><Button size="sm" onClick={() => void save()} disabled={busy}>{busy ? <Loader2 size={14} className="animate-spin" /> : "Salvar cupom"}</Button><Button size="sm" variant="ghost" onClick={() => setForm(null)}>Cancelar</Button></div>
    </div>}
    {isLoading ? <Loader2 size={16} className="animate-spin text-muted-foreground" /> : coupons.length === 0 && !form ? <p className="rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">Nenhum cupom cadastrado nesta loja.</p> :
      <ul className="space-y-2">{coupons.map(c => {
        const expired = c.expires_at && Date.parse(c.expires_at) <= Date.now();
        const exhausted = c.max_uses != null && c.paid_uses >= c.max_uses;
        return <li key={c.id} className="rounded-md border border-border p-2.5 text-xs">
          <div className="flex items-center gap-2">
            <strong className="flex-1 truncate font-mono text-[12.5px]">{c.code}</strong>
            <Switch checked={c.active} onCheckedChange={v => void toggle(c, v)} aria-label={`Ativar ${c.code}`} />
            <button type="button" aria-label={`Editar ${c.code}`} onClick={() => setForm({ id: c.id, code: c.code, type: c.discount_type as Form["type"], value: String(c.discount_value).replace(".", ","), min: c.min_subtotal ? String(c.min_subtotal).replace(".", ",") : "", maxUses: c.max_uses ? String(c.max_uses) : "", once: c.once_per_customer, starts: toLocal(c.starts_at), expires: toLocal(c.expires_at), active: c.active })} className="grid size-7 place-items-center rounded hover:bg-secondary"><Pencil size={13} /></button>
            <button type="button" aria-label={`Excluir ${c.code}`} onClick={() => void remove(c.id, c.code)} className="grid size-7 place-items-center rounded text-destructive hover:bg-secondary"><Trash2 size={13} /></button>
          </div>
          <p className="mt-1 text-muted-foreground">
            {c.discount_type === "percent" ? `${String(c.discount_value).replace(".", ",")}% de desconto` : `${brl(c.discount_value)} de desconto`}
            {c.min_subtotal > 0 ? ` · mínimo ${brl(c.min_subtotal)}` : ""} · {c.paid_uses}{c.max_uses != null ? `/${c.max_uses}` : ""} uso(s) pagos
            {c.once_per_customer ? " · 1 por cliente" : ""}
          </p>
          {(!c.active || expired || exhausted) && <p className="mt-1 font-semibold text-destructive">{!c.active ? "Desativado" : expired ? "Expirado" : "Limite atingido"}</p>}
        </li>;
      })}</ul>}
  </div>;
}

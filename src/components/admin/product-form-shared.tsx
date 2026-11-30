import * as React from "react";
import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from "lucide-react";
import { parseMoney } from "@/lib/format";

/** Peças compartilhadas dos formulários de produto (gerenciador clássico e nova central de catálogo). */

export const inputCls =
  "w-full rounded-lg border border-input bg-card px-3 py-2 text-[13px] outline-none focus:border-primary";

export const btnCls =
  "inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-2 text-[12px] font-bold";

export const num = (s: string) => parseMoney(s);

export function fileToBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

export function Field({ label, value, onChange, numeric = true }: { label: string; value: string; onChange: (v: string) => void; numeric?: boolean }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[11px] font-semibold text-muted-foreground">{label}</span>
      <input
        inputMode={numeric ? "decimal" : "text"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputCls} ${numeric ? "tnum" : ""}`}
      />
    </label>
  );
}

export function move<T>(list: T[], i: number, dir: -1 | 1): T[] {
  const j = i + dir;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j]!, next[i]!];
  return next;
}

export function moveTo<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

let dragState: { list: string; index: number } | null = null;

export function DragHandle() {
  return <span data-drag-handle aria-label="Arrastar para reordenar" title="Arrastar para reordenar" className="cursor-grab select-none px-0.5 text-[14px] leading-none text-muted-foreground active:cursor-grabbing">⋮⋮</span>;
}

export function DragCard({ list, index, onMove, children }: { list: string; index: number; onMove: (from: number, to: number) => void; children: React.ReactNode }) {
  const [armed, setArmed] = React.useState(false);
  const [over, setOver] = React.useState(false);
  return (
    <div
      draggable={armed}
      onPointerDown={(e) => setArmed(!!(e.target as HTMLElement).closest("[data-drag-handle]"))}
      onPointerUp={() => setArmed(false)}
      onDragStart={(e) => { dragState = { list, index }; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(index)); }}
      onDragEnd={() => { dragState = null; setArmed(false); setOver(false); }}
      onDragOver={(e) => { if (dragState?.list === list) { e.preventDefault(); setOver(true); } }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); if (dragState?.list === list) onMove(dragState.index, index); dragState = null; setArmed(false); }}
      className={`space-y-2 rounded-lg border p-2.5 transition-colors ${over ? "border-primary bg-primary/5" : "border-border"}`}
    >
      {children}
    </div>
  );
}

export function Order({ onUp, onDown, onRemove }: { onUp: () => void; onDown: () => void; onRemove: () => void }) {
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" aria-label="Subir" onClick={onUp}><ArrowUp size={14} /></button>
      <button type="button" aria-label="Descer" onClick={onDown}><ArrowDown size={14} /></button>
      <button type="button" aria-label="Remover" onClick={onRemove} className="text-destructive"><Trash2 size={14} /></button>
    </div>
  );
}

export function UploadBtn({ label, accept, onFile }: { label: string; accept: string; onFile: (file: File) => unknown }) {
  return (
    <label className={`${btnCls} cursor-pointer`}>
      <ImagePlus size={13} /> {label}
      <input type="file" hidden accept={accept} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void onFile(f); }} />
    </label>
  );
}

export function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset data-settings-section={title.replace(/\s*\(.*$/, "")} className="space-y-2.5">
      <legend className="mb-1 text-[13px] font-extrabold">{title}</legend>
      {children}
    </fieldset>
  );
}

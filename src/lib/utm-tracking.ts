/** Captura e preserva src/sck/UTMs da URL durante toda a navegação e o checkout. */
import { useEffect } from "react";
import { useLocation } from "@tanstack/react-router";

import { getStoreUtmifyScripts } from "./public-tracking.functions";

export const TRACKING_KEYS = ["src", "sck", "utm_source", "utm_campaign", "utm_medium", "utm_content", "utm_term"] as const;
export type TrackingParams = Partial<Record<(typeof TRACKING_KEYS)[number], string>>;

const KEY = "utm:tracking";
const TTL = 30 * 86400_000;

/** Guarda os parâmetros da URL atual (último clique vence). */
export function captureTracking() {
  if (typeof window === "undefined") return;
  const url = new URLSearchParams(window.location.search);
  const found: TrackingParams = {};
  for (const k of TRACKING_KEYS) { const v = url.get(k); if (v) found[k] = v.slice(0, 500); }
  if (Object.keys(found).length) {
    try { window.localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), params: found })); } catch { /* sem storage */ }
  }
}

export function readTracking(): TrackingParams {
  if (typeof window === "undefined") return {};
  captureTracking();
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as { at: number; params: TrackingParams } | null;
    if (!raw || Date.now() - raw.at > TTL) return {};
    return raw.params ?? {};
  } catch { return {}; }
}

export function useCaptureTracking() {
  useEffect(() => { captureTracking(); }, []);
}

const loaded = new Set<string>();
function addScript(src: string, attrs: Record<string, string> = {}) {
  if (loaded.has(src) || document.querySelector(`script[src="${src}"]`)) return;
  loaded.add(src);
  const s = document.createElement("script");
  s.src = src; s.async = true; s.defer = true;
  for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
  document.head.appendChild(s);
}

let requested: string | null = null;
type UtmifyTracker = { onDuplicateLoad: () => void };
const storeTrackers = new Map<string, Map<string, UtmifyTracker>>();

/** The official SDK resets its page-level deduplication through this callback. */
export function refreshUtmifyPage(trackers: Iterable<UtmifyTracker>) {
  for (const tracker of trackers) {
    try { tracker.onDuplicateLoad(); } catch { /* A vendor failure must not stop storefront navigation. */ }
  }
}

/** Carrega uma única vez os scripts oficiais da UTMify configurados para a loja. */
export function useUtmifyScripts(storeId: string | null | undefined) {
  const href = useLocation({ select: location => location.href });
  useEffect(() => {
    if (!storeId) return;
    refreshUtmifyPage(storeTrackers.get(storeId)?.values() ?? []);
    if (requested === storeId) return;
    requested = storeId;
    void getStoreUtmifyScripts({ data: { store_id: storeId } }).then((cfg) => {
      if (requested !== storeId) return;
      if (!cfg) { if (requested === storeId) requested = null; return; }
      if (cfg.utm_script_src) addScript(cfg.utm_script_src, { "data-utmify-prevent-xcod-sck": "", "data-utmify-prevent-subids": "" });
      const pixels = [
        ...(cfg.pixel_script_src && cfg.pixel_id ? [{ pixel_id: cfg.pixel_id, script_src: cfg.pixel_script_src }] : []),
        ...(cfg.extra_pixels ?? []),
      ];
      const primary = pixels[0]?.pixel_id;
      if (primary) {
        try { migrateUtmifyLeads(window.localStorage, primary, pixels.slice(1).map(p => p.pixel_id)); } catch { /* Storage may be disabled. */ }
      }
      // O script da UTMify lê window.pixelId ao iniciar e ignora uma segunda cópia na mesma
      // página (registro __utmifyTrackers). Cada pixel recebe sua própria cópia do script
      // (?px=) e o registro é liberado antes da próxima, com tempo para o PageView sair.
      const w = window as unknown as { pixelId?: string; __utmifyTrackers?: Record<string, UtmifyTracker> };
      const trackers = new Map<string, UtmifyTracker>();
      storeTrackers.set(storeId, trackers);
      if (pixels.length > 1) isolateUtmifyLeads(pixels.slice(1).map((p) => p.pixel_id), pixels.map((p) => p.pixel_id));
      const next = (i: number) => {
        const px = pixels[i]; if (!px) return;
        if (i > 0 && w.__utmifyTrackers) delete w.__utmifyTrackers["Meta"];
        w.pixelId = px.pixel_id;
        const s = document.createElement("script");
        const sep = px.script_src.includes("?") ? "&" : "?";
        s.src = pixels.length > 1 ? `${px.script_src}${sep}px=${encodeURIComponent(px.pixel_id)}` : px.script_src;
        s.async = true; s.setAttribute("data-utmify-pixel", px.pixel_id);
        s.onload = () => {
          const tracker = w.__utmifyTrackers?.["Meta"];
          if (tracker) {
            trackers.set(px.pixel_id, tracker);
            refreshUtmifyPage([tracker]);
          }
          window.setTimeout(() => next(i + 1), pixels[i + 1] ? 1500 : 0);
        };
        s.onerror = () => { s.remove(); window.setTimeout(() => next(i + 1), 0); };
        document.head.appendChild(s);
      };
      next(0);
    }).catch(() => { if (requested === storeId) requested = null; });
  }, [storeId, href]);
}

const LEAD_KEYS = new Set(["lead", "lead-google", "lead-kwai", "lead-taboola", "lead-tiktok"]);

/** Identifica qual cópia do script (?px=) está lendo/gravando o lead. */
export function pixelFromStack(stack: string | undefined, ids: string[]): string | null {
  if (!stack) return null;
  const matches = stack.matchAll(/https:\/\/cdn\.utmify\.com\.br\/scripts\/pixel\/pixel\.js\?[^\s)]*?\bpx=([a-zA-Z0-9%_-]+)(?=[&:\s)]|$)/g);
  for (const match of matches) {
    const candidate = match[1];
    if (candidate && ids.includes(candidate)) return candidate;
  }
  return null;
}

/** Chave do lead isolada por pixel adicional; o pixel principal mantém a chave original. */
export function scopedLeadKey(key: string, pixelId: string | null): string {
  return pixelId && LEAD_KEYS.has(key) ? `${key}:px:${pixelId}` : key;
}

/** Repair the old shared Meta lead without changing a valid dashboard's visitor identity. */
export function migrateUtmifyLeads(storage: Storage, primaryId: string, extraIds: string[]) {
  const leadId = (raw: string | null): string | null => {
    try {
      const id = JSON.parse(raw ?? "null")?.pixelId;
      return typeof id === "string" && /^[a-zA-Z0-9_-]{4,80}$/.test(id) ? id : null;
    } catch { return null; }
  };
  try {
    const slots = [{ key: "lead", id: primaryId }, ...extraIds.map(id => ({ key: scopedLeadKey("lead", id), id }))];
    const saved = slots.map(slot => ({ ...slot, raw: storage.getItem(slot.key) }));
    for (const { key, id, raw } of saved) {
      if (!raw || leadId(raw) === id) continue;
      const previousId = leadId(raw);
      if (previousId) {
        const destination = previousId === primaryId ? "lead" : scopedLeadKey("lead", previousId);
        if (leadId(storage.getItem(destination)) !== previousId) storage.setItem(destination, raw);
      }
      // A previous iteration may already have restored this slot to its proper dashboard.
      if (storage.getItem(key) === raw) storage.removeItem(key);
    }
    const primaryKey = scopedLeadKey("lead", primaryId);
    const primary = storage.getItem(primaryKey);
    if (!storage.getItem("lead") && leadId(primary) === primaryId) {
      storage.setItem("lead", primary!);
      storage.removeItem(primaryKey);
    }
  } catch { /* Unavailable storage keeps the vendor's normal behavior. */ }
}

let isolated = false;
/**
 * O script da UTMify guarda o visitante sempre em localStorage["lead"]. Com duas dashboards,
 * a segunda cópia reaproveitava o lead da primeira e nunca consultava os pixels do Facebook
 * dela. Cada cópia adicional passa a usar sua própria chave.
 */
export function isolateUtmifyLeads(extraIds: string[], allIds: string[] = extraIds) {
  if (isolated || typeof window === "undefined" || !extraIds.length) return;
  let storage: Storage;
  try { storage = window.localStorage; } catch { return; }
  const w = window as unknown as { pixelId?: string };
  // A consulta de IP pode demorar mais que o intervalo entre scripts. Cada cópia deve
  // continuar lendo seu ID, mesmo depois que a outra mudou o valor global.
  const descriptor = Object.getOwnPropertyDescriptor(window, "pixelId");
  if (descriptor && !descriptor.configurable) return;
  let currentId = w.pixelId;
  Object.defineProperty(window, "pixelId", {
    configurable: true,
    enumerable: true,
    get: () => pixelFromStack(new Error().stack, allIds) ?? currentId,
    set: (value: string) => { currentId = value; },
  });
  isolated = true;
  const proto = Storage.prototype;
  const get = proto.getItem, set = proto.setItem, remove = proto.removeItem;
  const scope = (store: Storage, key: string) => {
    if (store !== storage || !LEAD_KEYS.has(key)) return key;
    // Match the nearest SDK frame first, including the primary's frame in nested callbacks.
    const id = pixelFromStack(new Error().stack, allIds);
    return scopedLeadKey(key, id && extraIds.includes(id) ? id : null);
  };
  proto.getItem = function (key: string) { return get.call(this, scope(this, String(key))); };
  proto.setItem = function (key: string, value: string) { return set.call(this, scope(this, String(key)), value); };
  proto.removeItem = function (key: string) { return remove.call(this, scope(this, String(key))); };
}

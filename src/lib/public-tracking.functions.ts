import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Keep storefront reads separate from the admin settings/middleware modules.
// Handlers still read the same current, store-scoped settings on the server.
export const getStorePixel = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => z.object({ store_id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const { loadMetaSettings } = await import("./meta.server");
    const row = await loadMetaSettings(data.store_id);
    if (!row || !row.enabled || !row.pixel_id) return null;
    return { pixel_id: row.pixel_id, track_pending: row.track_pending };
  });

export const getStoreUtmifyScripts = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => z.object({ store_id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const { loadUtmifySettings } = await import("./utmify.server");
    const row = await loadUtmifySettings(data.store_id, false);
    if (!row) return null;
    return {
      utm_script_src: row.utm_script_enabled ? row.utm_script_src : null,
      pixel_script_src: row.pixel_enabled ? row.pixel_script_src : null,
      pixel_id: row.pixel_enabled ? row.pixel_id : null,
      extra_pixels: (row.extra_pixels ?? []).filter((x) => x.enabled && x.pixel_id && x.script_src).map((x) => ({ pixel_id: x.pixel_id, script_src: x.script_src })),
    };
  });

import { z } from "zod";

const color = z.string().regex(/^#[0-9a-f]{6}$/i);
export const headerGradientSchema = z.object({
  preset_version: z.literal(1).optional(),
  enabled: z.boolean().optional(),
  color1: color.optional(), color2: color.optional(), color3: color.optional(),
  thickness: z.number().int().min(1).max(8).optional(),
  direction: z.enum(["ltr", "rtl"]).optional(),
  animated: z.boolean().optional(),
  speed: z.number().int().min(2).max(20).optional(),
});
export type HeaderGradientSettings = z.infer<typeof headerGradientSchema>;

/** One approved starting style; saved off states and later edits keep the marker. */
export function prepareHeaderGradientLine(raw?: HeaderGradientSettings, storeId?: string): HeaderGradientSettings | undefined {
  if (storeId !== "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8" || raw?.preset_version === 1) return raw;
  return { ...raw, preset_version: 1, enabled: true, color1: "#8b7340", color2: "#eacb8d", color3: "#b35309", thickness: 3, direction: raw?.direction ?? "ltr", animated: true, speed: 4 };
}

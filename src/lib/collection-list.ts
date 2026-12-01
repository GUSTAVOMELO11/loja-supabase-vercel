import { z } from "zod";
import type { HomeCollection, HomeSettings, StoreSettings } from "./product-types";

export function collectionIconName(collection: HomeCollection): string {
  return collection.icon_label?.trim() || collection.title;
}

const color = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i)
  .optional();
export const collectionListSchema = z.object({
  model: z.enum(["classic", "clean"]).optional(),
  preset_version: z.literal(1).optional(),
  finish: z.enum(["standard", "luminous"]).optional(),
  finish_version: z.literal(1).optional(),
  title: z.string().max(80).optional(),
  show_title: z.boolean().optional(),
  background: color,
  text_color: color,
  icon_background: color,
  icon_color: color,
  separator_color: color,
  separators: z.boolean().optional(),
  title_size: z.number().int().min(14).max(24).optional(),
  layout: z.enum(["grid", "carousel"]).optional(),
  size: z.number().int().min(50).max(100).optional(),
  spacing: z.number().int().min(50).max(150).optional(),
});
export type CollectionListConfig = z.infer<typeof collectionListSchema>;
export const CLEAN_COLLECTION_LIST = {
  finish: "standard" as "standard" | "luminous",
  model: "clean" as const,
  title: "Explore por categoria",
  show_title: true,
  background: "#ffffff",
  text_color: "#202024",
  icon_background: "#ffe7ea",
  icon_color: undefined as string | undefined,
  separator_color: "#e8e8ed",
  separators: true,
  title_size: 20,
  layout: "grid" as "grid" | "carousel",
  size: 100,
  spacing: 100,
};
export function resolveCollectionList(raw: CollectionListConfig | undefined) {
  const look = { ...CLEAN_COLLECTION_LIST, model: "classic" as "classic" | "clean" };
  for (const [key, value] of Object.entries(raw ?? {})) {
    if (value !== undefined && key in look) Object.assign(look, { [key]: value });
  }
  return { ...look, ...(raw?.finish_version !== undefined ? { finish_version: raw.finish_version } : {}) };
}

function categoryIcon(title: string) {
  const text = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (/camera|cftv|seguranca/.test(text)) return "cctv";
  if (/mais vendidos|best sellers/.test(text)) return "flame";
  if (/moveis|movel|decoracao|quarto/.test(text)) return "armchair";
  return "shopping-bag";
}

/** The model changes only this navigation's look. Catalog content, links,
 * order, disabled collections and the product sections stay as registered. */
export function applyCollectionListModel(
  home: HomeSettings,
  model: "classic" | "clean",
): HomeSettings {
  if (model === "classic")
    return { ...home, collection_list: { ...home.collection_list, model, preset_version: 1 } };
  return {
    ...home,
    collection_list: {
      ...CLEAN_COLLECTION_LIST,
      ...home.collection_list,
      model,
      preset_version: 1,
    },
    ...(home.collections
      ? {
          collections: home.collections.map((collection) => ({
            ...collection,
            icon:
              !collection.icon ||
              (collection.icon === "shopping-bag" && home.collection_list?.preset_version !== 1)
                ? categoryIcon(collection.title)
                : collection.icon,
          })),
        }
      : {}),
  };
}

/** Approved once for the existing Praxis list, including restored drafts.
 * The version prevents subsequent manual choices from being reset. */
export function prepareStoreCollectionList<T extends Pick<StoreSettings, "id" | "home">>(
  store: T,
): T {
  const home = store.home;
  if (
    store.id !== "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8" ||
    !home?.collections?.length ||
    home.collection_list?.preset_version === 1
  )
    return store;
  return { ...store, home: applyCollectionListModel(home, home.collection_list?.model ?? "clean") };
}

import { createMiddleware } from "@tanstack/react-start";
import { getStorePixel, getStoreUtmifyScripts } from "./public-tracking.functions";
import { getCartProducts, getCheckoutProduct, getFeaturedProduct, getMoreReviews, getProductBySlug, getStoreSettings, listActiveProducts, listHomeReviewSources } from "./store.functions";

// These GET handlers already use anonymous, store-scoped database reads and do
// not consume an authenticated context. Do not include orders, payment calls,
// previews, administrative reads or any mutation in this list.
const publicReads = [getStorePixel, getStoreUtmifyScripts, getCartProducts, getCheckoutProduct, getFeaturedProduct, getMoreReviews, getProductBySlug, getStoreSettings, listActiveProducts, listHomeReviewSources];

/** Keep the generated token attachment unchanged for every other server call.
 * Public browsing must not download/initialize the administrative login SDK. */
export const attachStorefrontAuth = createMiddleware({ type: "function" }).client(async options => {
  // TanStack attaches this compiled metadata at runtime. If it is unavailable,
  // retain the generated authentication path instead of exempting a request.
  if (options.method === "GET" && publicReads.some(fn => {
    const meta = (fn as unknown as { serverFnMeta?: { id?: string } }).serverFnMeta;
    return typeof meta?.id === "string" && meta.id === options.serverFnMeta.id;
  })) {
    return options.next();
  }
  const { attachSupabaseAuth } = await import("@/integrations/supabase/auth-attacher");
  const attach = attachSupabaseAuth.options.client;
  if (!attach) throw new Error("Authentication middleware is unavailable.");
  return attach(options);
});

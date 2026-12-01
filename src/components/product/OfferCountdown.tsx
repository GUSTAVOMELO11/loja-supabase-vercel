import { useStoreCountdown, type CountdownProduct } from "@/lib/store-countdown";
import { clock } from "@/lib/format";

/** Shared purchase countdown; its duration and expiry remain store-scoped. */
export function Countdown({ store, product }: { store?: { id?: string | null; checkout?: unknown } | null | undefined; product?: CountdownProduct }) {
  return <>{clock(useStoreCountdown(store, product))}</>;
}

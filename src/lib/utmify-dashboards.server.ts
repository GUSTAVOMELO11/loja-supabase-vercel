export type DashboardPixel = { pixel_id: string; label: string; enabled: boolean; product_ids?: string[] };

/** Empty selection keeps the legacy behaviour: the dashboard receives every product. */
export function dashboardCoversOrder(selected: string[] | null | undefined, orderProductIds: string[]): boolean {
  if (!selected?.length) return true;
  return orderProductIds.some((id) => selected.includes(id));
}
export type DashboardDestination = { pixel_id: string; label: string; token: string };

/** Credential equality is checked only in memory; credentials never identify audit rows. */
export function additionalDestinations(primaryToken: string | null, pixels: DashboardPixel[], tokens: Record<string, string>, orderProductIds?: string[]): DashboardDestination[] {
  const seen = new Set(primaryToken ? [primaryToken] : []);
  return pixels.flatMap((pixel) => {
    const token = tokens[pixel.pixel_id];
    if (!pixel.enabled || !token || seen.has(token)) return [];
    if (orderProductIds && !dashboardCoversOrder(pixel.product_ids, orderProductIds)) return [];
    seen.add(token);
    return [{ pixel_id: pixel.pixel_id, label: pixel.label || 'Dashboard adicional', token }];
  });
}

export function nextDashboardToken(input: { api_token?: string; clear_api_token?: boolean }, saved: string | undefined): string | null {
  if (input.clear_api_token) return null;
  return input.api_token?.trim() || saved || null;
}

export type DashboardStatus = 'waiting_payment' | 'paid' | 'refunded';
export type DashboardDelivery = { status: DashboardStatus; state: 'sending' | 'sent' | 'failed' };

export function shouldClaimDashboard(status: DashboardStatus, deliveries: DashboardDelivery[]): boolean {
  if (deliveries.some((row) => row.status === status && row.state !== 'failed')) return false;
  // A confirmed/refunded order must never go backwards, even after a failed attempt.
  if (status === 'waiting_payment' && deliveries.some((row) => row.status !== 'waiting_payment')) return false;
  if (status === 'paid' && deliveries.some((row) => row.status === 'refunded')) return false;
  return true;
}

export type DashboardDeliveryPort = {
  claim: (destination: DashboardDestination, status: DashboardStatus) => Promise<boolean>;
  send: (destination: DashboardDestination) => Promise<{ ok: boolean; status: number; error?: string }>;
  finish: (destination: DashboardDestination, status: DashboardStatus, result: { ok: boolean; status: number; error?: string }) => Promise<void>;
};

/** Each destination owns its claim and result; one dashboard never gates another. */
export async function dispatchAdditionalDashboards(destinations: DashboardDestination[], status: DashboardStatus, port: DashboardDeliveryPort): Promise<boolean> {
  const attempted = await Promise.all(destinations.map(async (destination) => {
    try {
      if (!await port.claim(destination, status)) return false;
      const result = await port.send(destination).catch(() => ({ ok: false, status: 0, error: 'Falha de conexão com a UTMify.' }));
      await port.finish(destination, status, result);
      return true;
    } catch { return false; }
  }));
  return attempted.some(Boolean);
}
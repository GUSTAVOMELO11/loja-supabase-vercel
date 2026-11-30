/** Stable globally store/order-scoped label, not a provider idempotency guarantee. */
export const lunarpayReference = (storeId: string, orderId: string) => `lunar:${storeId}:${orderId}`;
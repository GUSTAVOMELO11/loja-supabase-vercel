import { orderProductLines } from './order-extras';
type Product = { id: string; name: string; store_id: string | null };
type Sale = { id: string; product_id: string | null; store_id: string | null; status: string; quantity: number; product_snapshot?: unknown };

/** Count paid checkouts once, separately from units, within the selected store. */
export function storeProductSales(storeId: string, products: Product[], orders: Sale[]) {
  const paid = [...new Map(orders.map((order) => [order.id, order])).values()]
    .filter((order) => order.store_id === storeId && ["pago", "reembolso_parcial"].includes(order.status));
  return products.filter((product) => product.store_id === storeId).map((product) => {
    const sales = paid.filter((order) => orderProductLines(order).some(i => i.product_id === product.id));
    return { id: product.id, name: product.name, sales: sales.length, units: sales.reduce((total, order) => total + orderProductLines(order).filter(i => i.product_id === product.id).reduce((s, i) => s + i.quantity, 0), 0) };
  });
}
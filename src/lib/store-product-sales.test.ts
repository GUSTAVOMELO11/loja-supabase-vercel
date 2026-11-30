import { describe, expect, it } from "vitest";
import { storeProductSales } from "./store-product-sales";

const products = [{ id: "p1", name: "Produto 1", store_id: "loja1" }, { id: "p2", name: "Produto 2", store_id: "loja1" }, { id: "p3", name: "Produto 3", store_id: "loja2" }];
const order = { id: "o1", product_id: "p1", store_id: "loja1", status: "pago", quantity: 3 };
describe("vendas por produto da loja", () => {
  it("mostra todos os produtos cadastrados, inclusive sem vendas", () => {
    expect(storeProductSales("loja1", products, [])).toEqual([{ id: "p1", name: "Produto 1", sales: 0, units: 0 }, { id: "p2", name: "Produto 2", sales: 0, units: 0 }]);
  });
  it("conta uma venda paga e três unidades sem duplicar o pedido", () => {
    expect(storeProductSales("loja1", products, [order, order])[0]).toMatchObject({ sales: 1, units: 3 });
  });
  it("não conta pedidos pendentes, cancelados ou de outra loja", () => {
    expect(storeProductSales("loja1", products, [{ ...order, status: "pendente" }, { ...order, id: "o2", status: "cancelado" }, { ...order, id: "o3", store_id: "loja2" }])[0]?.sales).toBe(0);
  });
});

it('counts every product and its units once per paid checkout, including separate variants', () => {
  const sale = { ...order, product_snapshot: { cart_items: [{ product_id: 'p1', quantity: 2 }, { product_id: 'p1', quantity: 3 }, { product_id: 'p2', quantity: 4 }] } };
  expect(storeProductSales('loja1', products, [sale, sale])).toMatchObject([{ id: 'p1', sales: 1, units: 5 }, { id: 'p2', sales: 1, units: 4 }]);
});

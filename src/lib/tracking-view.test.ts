import { describe, expect, it } from "vitest";
import { buildTrackingView, currentStepIndex } from "./tracking-view";

const paidOrder = { status: "pago", paid_at: "2026-11-01T10:00:00Z" };
const unpaidOrder = { status: "aguardando_pagamento", paid_at: null };

describe("currentStepIndex", () => {
  it("pedido sem pagamento não mostra nenhuma etapa de entrega", () => {
    expect(currentStepIndex(unpaidOrder, null)).toBe(-1);
  });

  it("pagamento aprovado sem envio significa apenas 'preparando', nunca 'enviado'", () => {
    expect(currentStepIndex(paidOrder, null)).toBe(1);
  });

  it("envio postado marca 'pedido enviado'", () => {
    const shipment = { send_status: "enviado", delivery_status: "postado", tracking_code: "BR123", provider: "magnus", updated_at: "2026-11-02T10:00:00Z" };
    expect(currentStepIndex(paidOrder, shipment)).toBe(2);
  });

  it("entregue marca a última etapa", () => {
    const shipment = { send_status: "enviado", delivery_status: "entregue", tracking_code: "BR123", provider: "magnus", updated_at: "2026-11-05T10:00:00Z" };
    expect(currentStepIndex(paidOrder, shipment)).toBe(5);
  });
});

describe("buildTrackingView", () => {
  it("sem dados da transportadora, informa que o rastreamento não está disponível", () => {
    const view = buildTrackingView(paidOrder, null);
    expect(view.available).toBe(false);
    expect(view.tracking_code).toBeNull();
  });

  it("com envio real, expõe código, transportadora e última atualização", () => {
    const shipment = { send_status: "enviado", delivery_status: "em_transito", tracking_code: "BR123", provider: "magnus", updated_at: "2026-11-03T10:00:00Z" };
    const view = buildTrackingView(paidOrder, shipment);
    expect(view.available).toBe(true);
    expect(view.tracking_code).toBe("BR123");
    expect(view.carrier).toBe("magnus");
    expect(view.stepIndex).toBe(3);
  });
});

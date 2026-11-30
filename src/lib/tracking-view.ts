/** Mapeamento puro do pedido + envio para as etapas públicas de rastreamento. */

export type TrackingStepKey =
  | "confirmado"
  | "preparando"
  | "enviado"
  | "em_transito"
  | "saiu_para_entrega"
  | "entregue";

export const TRACKING_STEPS: { key: TrackingStepKey; label: string }[] = [
  { key: "confirmado", label: "Pedido confirmado" },
  { key: "preparando", label: "Preparando pedido" },
  { key: "enviado", label: "Pedido enviado" },
  { key: "em_transito", label: "Em transporte" },
  { key: "saiu_para_entrega", label: "Saiu para entrega" },
  { key: "entregue", label: "Pedido entregue" },
];

export type TrackingOrderInput = {
  status: string;
  paid_at: string | null;
};

export type TrackingShipmentInput = {
  send_status: string;
  delivery_status: string;
  tracking_code: string | null;
  provider: string;
  updated_at: string;
} | null;

const DELIVERY_RANK: Record<string, number> = {
  aguardando_postagem: 0,
  postado: 2,
  em_transito: 3,
  saiu_para_entrega: 4,
  entregue: 5,
  devolvido: 3,
  problema: 3,
};

/** Índice da etapa atual (0-5). Pagamento aprovado não significa enviado. */
export function currentStepIndex(order: TrackingOrderInput, shipment: TrackingShipmentInput): number {
  const paid = Boolean(order.paid_at) || !["aguardando_pagamento", "cancelado", "recusado"].includes(order.status);
  if (!paid) return -1; // aguardando pagamento: nenhuma etapa de entrega concluída
  let step = 1; // confirmado + preparando
  if (shipment) {
    const shipped = shipment.send_status === "enviado" || shipment.send_status === "manual" || shipment.delivery_status !== "aguardando_postagem";
    if (shipped) step = Math.max(step, 2);
    step = Math.max(step, DELIVERY_RANK[shipment.delivery_status] ?? 0);
  }
  return step;
}

export type TrackingView = {
  stepIndex: number;
  paid: boolean;
  tracking_code: string | null;
  carrier: string | null;
  last_update: string | null;
  available: boolean;
};

export function buildTrackingView(order: TrackingOrderInput, shipment: TrackingShipmentInput): TrackingView {
  const stepIndex = currentStepIndex(order, shipment);
  const hasShipmentInfo = Boolean(shipment && (shipment.tracking_code || shipment.delivery_status !== "aguardando_postagem"));
  return {
    stepIndex,
    paid: stepIndex >= 0,
    tracking_code: shipment?.tracking_code ?? null,
    carrier: shipment ? shipment.provider : null,
    last_update: shipment?.updated_at ?? null,
    available: hasShipmentInfo,
  };
}

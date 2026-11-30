import { describe, expect, it } from "vitest";
import { filterGateways, gatewayManagementStatus } from "./management";
describe("Central de gateways", () => {
  it("lista apenas a Wappi como cartão; Blackcat, PinPay e FreePay são só Pix", () => {
    expect(filterGateways("card", "").map(g => g.id)).toEqual(["wappi"]);
    expect(filterGateways("card", "PinPay")).toHaveLength(0);
    expect(filterGateways("card", "FreePay")).toHaveLength(0);
    expect(filterGateways("pix", "PinPay")[0]?.id).toBe("pinpay");
  });
  it("pesquisa por método com ou sem acento", () => {
    expect(filterGateways("card", "cartao")).toHaveLength(1);
    expect(filterGateways("pix", "pix")).toHaveLength(17);
    expect(filterGateways("pix", "Appmax")).toHaveLength(0);
  });
  it("provedor selecionado sem pagamentos habilitados não é ativo", () => {
    expect(gatewayManagementStatus({ implemented: true, configured: true, selected: true, enabled: false })).toBe("Disponível");
  });
  it("credenciais salvas não comprovam conexão nem ativação", () => {
    expect(gatewayManagementStatus({ implemented: true, configured: true, selected: false, enabled: true })).toBe("Disponível");
  });
  it("integração incompleta não fica ativa mesmo se selecionada", () => {
    expect(gatewayManagementStatus({ implemented: false, configured: true, selected: true, enabled: true })).toBe("Indisponível");
  });
});

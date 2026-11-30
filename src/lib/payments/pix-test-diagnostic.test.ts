import { describe, expect, it } from "vitest";
import { pixTestDiagnostic } from "./pix-test-diagnostic";
import { pixTestGuidance, type PixTestAttempt } from "./pix-test";

describe("Private gateway diagnostics", () => {
  it("keeps a real validation reason and recognized field, never its values or credentials", () => {
    const secret = "fixture-private-key-12345678";
    const result = pixTestDiagnostic(
      422,
      {
        message: "Invalid customer data",
        errors: {
          "customer.document": ["CPF 529.982.247-25 inválido"],
          "customer.email": ["cliente@example.com inválido"],
        },
        customer: { name: "DO NOT COPY", secret },
        headers: { Authorization: secret },
      },
      [secret],
    );
    expect(result.http_status).toBe(422);
    expect(result.fields).toEqual(["customer.document", "customer.email"]);
    expect(result.message).toContain("CPF");
    expect(JSON.stringify(result)).not.toMatch(/529|cliente@example|DO NOT COPY|fixture-private/);
  });
  it("extracts error_messages and Asaas descriptions, not arbitrary response properties", () => {
    expect(
      pixTestDiagnostic(400, {
        error_messages: [{ message: "A conta não está habilitada para Pix" }],
      }).message,
    ).toBe("A conta não está habilitada para Pix");
    expect(
      pixTestDiagnostic(400, {
        errors: [{ code: "invalid_value", description: "Valor abaixo do mínimo" }],
        key: "never-echo",
      }).message,
    ).toBe("Valor abaixo do mínimo");
  });
  it("redacts raw, Basic, bearer, URL and unknown long-token values", () => {
    const result = pixTestDiagnostic(
      403,
      {
        message:
          "auth=fixture-secret Bearer other-secret https://example.com/?token=private token=another-secret Authorization: abcdef0123456789abcdef0123456789abcdef",
      },
      ["fixture-secret"],
    );
    expect(result.message).not.toMatch(
      /fixture-secret|other-secret|example.com|another-secret|abcdef0123456789/,
    );
  });
  it("does not infer a CEP problem from the word Exception", () => {
    const result = pixTestDiagnostic(400, { message: "Exception: empresa sem adquirente" });
    expect(result.fields).toEqual([]);
    expect(result.message).toContain("empresa sem adquirente");
    const attempt = { status: "refused", result: { diagnostic: result } } as PixTestAttempt;
    expect(pixTestGuidance(attempt)).not.toMatch(/CPF|e-mail|telefone|CEP/);
  });
  it("rejects HTML and falls back without blaming the customer", () => {
    const result = pixTestDiagnostic(502, "<html><body>secret debug data</body></html>");
    expect(result.message).toContain("HTTP 502");
    expect(result.message).not.toContain("secret");
    expect(pixTestDiagnostic(null, null).message).toContain("Não houve confirmação");
  });
  it("limits the error description and never includes arbitrary fields", () => {
    const result = pixTestDiagnostic(400, {
      message: "Erro ".repeat(300),
      errors: { "https://evil.example/secret": "invalid" },
    });
    expect(result.message.length).toBeLessThanOrEqual(600);
    expect(result.fields).toEqual([]);
  });
});

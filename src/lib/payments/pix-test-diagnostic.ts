export type PixTestDiagnostic = {
  http_status: number | null;
  fields: string[];
  message: string;
};

const fieldPattern =
  /^(?:customer\.)?(?:name|email|phone|mobilephone|document(?:\.number|\.type)?|cpf|cnpj|cpfcnpj)$|^(?:amount|value|total|items(?:\[\d*\])?(?:\.(?:amount|title|quantity|unit_price|unitprice))?|shipping(?:\.(?:fee|address(?:\.(?:street|street_number|number|city|state|zip_code|zipcode|neighborhood|country))?))?|pix(?:\.(?:expirationinseconds|expires_in_days))?|postbackurl|postback_url|metadata|company|merchant|acquirer|credentials|api_key|token)$/i;

/** Only error descriptions and recognized field paths; never echo a response object. */
export function pixTestDiagnostic(
  status: number | null,
  body: unknown,
  sensitiveValues: string[] = [],
): PixTestDiagnostic {
  const messages: string[] = [];
  const fields = new Set<string>();
  const addField = (value: unknown) => {
    const path = Array.isArray(value) ? value.join(".") : value;
    if (typeof path === "string" && path.length < 100 && fieldPattern.test(path)) fields.add(path);
  };
  const visit = (value: unknown, depth = 0) => {
    if (depth > 4 || messages.length >= 8 || value == null) return;
    if (typeof value === "string") {
      if (value.length <= 2000 && !/<(?:html|script|body|!doctype)/i.test(value))
        messages.push(value);
      return;
    }
    if (Array.isArray(value)) {
      value.slice(0, 8).forEach((item) => visit(item, depth + 1));
      return;
    }
    if (typeof value !== "object") return;
    const record = value as Record<string, unknown>;
    for (const key of ["field", "path", "property", "param"]) addField(record[key]);
    for (const key of [
      "message",
      "detail",
      "description",
      "reason",
      "error",
      "error_messages",
      "errors",
      "issues",
    ]) {
      const item = record[key];
      if (key === "errors" && item && typeof item === "object" && !Array.isArray(item)) {
        for (const [field, error] of Object.entries(item).slice(0, 12)) {
          addField(field);
          visit(error, depth + 1);
        }
      } else if (item != null) visit(item, depth + 1);
    }
    if (record["data"] && typeof record["data"] === "object") visit(record["data"], depth + 1);
  };
  visit(body);
  const redact = (text: string) => {
    let result = text;
    const values = [...new Set(sensitiveValues.filter(Boolean))].sort(
      (a, b) => b.length - a.length,
    );
    for (const value of values) result = result.split(value).join("[oculto]");
    return result
      .replace(/(?:https?:\/\/|www\.)\S+/gi, "[URL oculta]")
      .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[e-mail oculto]")
      .replace(/\b(?:Bearer|Basic)\s+[A-Za-z\d+/=._-]+/gi, "[credencial oculta]")
      .replace(/(?:sk_(?:live|test)_|pk_(?:live|test)_|eyJ)[A-Za-z\d._-]+/g, "[credencial oculta]")
      .replace(
        /\b(?:secret|password|authorization|api[_-]?key|access[_-]?token|token|chave)\s*[:=]\s*[^\s,;]+/gi,
        "[credencial oculta]",
      )
      .replace(/\b[A-Za-z\d_+/=-]{32,}\b/g, "[identificador oculto]")
      .replace(/\d[\d .()/-]{5,}\d/g, "[número oculto]")
      .replace(/[<>]/g, " ")
      .replace(/\p{Cc}/gu, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 600);
  };
  const message = redact([...new Set(messages)].join(" · "));
  return {
    http_status: status,
    fields: [...fields].slice(0, 12),
    message:
      message ||
      (status
        ? `O gateway retornou HTTP ${status}, sem informar um motivo específico.`
        : "Não houve confirmação do gateway. Confira a tentativa antes de gerar outro Pix."),
  };
}

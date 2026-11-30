import type { GatewayConfig } from "./providers.server";

export type GatewayDiagnosticEvent =
  { stage: "request" } | { stage: "response"; http_status: number; body: unknown };

/** Per-call observer for authenticated Pix tests. Ordinary checkout requests are untouched. */
export async function gatewayRequest(
  config: GatewayConfig,
  url: string,
  init?: RequestInit,
): Promise<Response> {
  if (!config.observe) return fetch(url, init);
  const observe = (event: GatewayDiagnosticEvent) => {
    try {
      config.observe?.(event);
    } catch {
      /* Diagnostics must never issue another request. */
    }
  };
  observe({ stage: "request" });
  const response = await fetch(url, {
    ...init,
    redirect: "manual",
    signal: init?.signal ?? AbortSignal.timeout(25000),
  });
  let body: unknown = null;
  try {
    const reader = response.clone().body?.getReader();
    if (reader) {
      const decoder = new TextDecoder();
      let text = "";
      while (text.length < 16000) {
        const part = await reader.read();
        if (part.done) break;
        text += decoder.decode(part.value, { stream: true });
      }
      void reader.cancel().catch(() => {});
      text = text.slice(0, 16000);
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    }
  } catch {
    /* The original response remains available to its adapter. */
  }
  observe({ stage: "response", http_status: response.status, body });
  return response;
}

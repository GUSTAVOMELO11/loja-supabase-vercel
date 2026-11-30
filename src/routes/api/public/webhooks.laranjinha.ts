import { createFileRoute } from "@tanstack/react-router";
import { handleLaranjinhaWebhook } from "@/lib/payments/laranjinha-webhook.server";

export const Route = createFileRoute("/api/public/webhooks/laranjinha")({
  server: { handlers: { POST: ({ request }) => handleLaranjinhaWebhook(request) } },
});

/** Tracking OTP e-mail is independent of hosting; no request is made until configured. */
export async function sendTransactionalEmail(input: { to: string; fromName: string; subject: string; html: string; text: string; idempotencyKey: string }): Promise<void> {
  const apiKey = process.env['RESEND_API_KEY'];
  const from = process.env['EMAIL_FROM'];
  if (!apiKey || !from) throw new Error('Envio de e-mail não configurado.');
  const name = input.fromName.replace(/[<>\r\n]/g, ' ').trim();
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': input.idempotencyKey },
    body: JSON.stringify({ from: `${name} <${from}>`, to: [input.to], subject: input.subject, html: input.html, text: input.text }),
  });
  if (!response.ok) throw new Error('Não foi possível enviar o e-mail de verificação.');
}

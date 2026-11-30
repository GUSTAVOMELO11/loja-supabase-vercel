# Celestefy Pix

Integração separada de VenusPay e CrazyPay, baseada em `https://app.celestefy.com/docs` e no bundle público `ApiDocumentation-CkmvDOJ0.js`, conferidos em 21/11/2026.

## Contrato e segurança
- Base própria fixa HTTPS; `x-api-key` privada da loja, formato `sk_live_`.
- Teste manual usa exclusivamente GET `/balance`, exigindo HTTP 200, `success: true`, `currency: BRL`. Saldo e corpo do provedor não são retornados ao painel nem registrados em logs.
- POST `/process-payment` envia reais, mínimo 5, máximo 1.000.000, método `pix` explícito, nome/e-mail e campos opcionais somente quando preenchidos. Metadata identifica loja, pedido e provedor.
- Resposta de criação exige UUID, `success: true` e copia-e-cola EMV; os dois nomes oficiais do campo de imagem são suportados. Nenhum POST ambíguo é reenviado automaticamente: bloqueio durável e condicional, inclusive falhas de persistência.
- GET `/check-payment-status` é público no provedor e **não fornece valor no contrato padrão**. Consulta somente UUID persistido por criação autenticada; verifica associação local loja/pedido/provedor/método/snapshot de centavos antes da consulta e novamente antes do update condicional.
- Não inventa `amount`/metadata na resposta de status. Não altera total/snapshot, não regride estados finais, preserva `paid_at` e campos JSON não relacionados e reutiliza tracking existente após confirmação.
- Sem webhook Celestefy nesta etapa; URL não exibida nem enviada. Callback genérico também recusa Celestefy, impedindo confirmação fora do polling protegido.
- Ativação manual continua exigindo administrador com segundo fator, credenciais, teste da versão atual com validade de 24h e operação auditada existente. Cartão indisponível.

## Migração e entrega
Migração Lovable `drizzle/migrations/0016_celestefy_pix_gateway.sql`: amplia apenas os dois CHECKs e acrescenta api_key em gateway_required_keys; gateway_supports_method, outras constraints e permissões ficam intactos. Nenhuma configuração de loja foi criada ou alterada; CrazyPay e Celestefy continuam sem credenciais/inativos. Sem cobrança ou publicação.

Os testes de contrato, painel, criação concorrente, POST ambíguo, consulta pública restrita, snapshot e ativação usam mocks exclusivamente. Conexão real depende de credenciais e ação manual futuras do lojista.
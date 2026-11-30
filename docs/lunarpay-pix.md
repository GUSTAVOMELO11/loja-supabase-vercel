# LunarPay Pix

Contrato conferido em 21/11/2026 no bundle oficial `https://lunarpay.site/assets/dashboard-react-next/assets/ApiDocsPage-CclzedWV.js`.

- Base fixa `https://pixghost.site`; Authorization Bearer api_key privada por loja.
- Teste manual somente GET `/api_balance.php`: HTTP 200 e formato completo success/balance/pending_withdrawals/available/api_send_enabled. Valores não saem do servidor e não são logados.
- Criação POST `/api.php`: reais, mínimo R$ 2,00, external_id estável e isolado por loja/pedido. Tracking opcional limitado a utm_source/medium/campaign/content/term, sck e src. Não envia comprador nem callback.
- API explicitamente não deduplica POST, nem por external_id. Lock condicional durável impede concorrência, reenvio após timeout/resposta ambígua e falha de persistência. Uma recusa comprovada pode liberar correção; nenhuma reconciliação faz novo POST.
- Criação exige success, pix_id, bruto exatamente igual aos centavos do pedido e pix_code EMV. qr_image não é usado nem carregado; QR PNG gerado localmente por qrcode. Validade 20 minutos, preservada no checkout.
- Polling autenticado GET `/check_status.php?external_id=...` recebe contexto associado no servidor. pix_id fica como transaction_id, nunca é transformado em ID numérico de consulta. Resposta exige id numérico interno, external_id, pix_id, status, amount bruto, amount_net e created_at; amount_net não precifica nem confirma a compra.
- Confirmação verifica loja/pedido/provedor/método, referência e pix_id persistidos por criação autenticada, bruto e snapshot. Update condicional preserva total, snapshots, paid_at e campos não relacionados; tracking existente só depois do update. Estados finais não regridem.
- Quando um POST ambíguo não deixou pix_id confirmado/persistido, o fluxo permanece bloqueado. O contrato não garante external_id único nem documenta qual cobrança retorna em caso de repetição; não é seguro vincular automaticamente só pelo rótulo/valor. Quando pix_id está persistido, polling reconcilia normalmente sem POST.
- Somente polling: callback genérico recusa LunarPay, sem URL de webhook exposta.
- Redirects usam manual e falham fechados: o runtime publicado rejeita redirect:error antes da consulta; manual mais rejeição de 3xx mantém a proteção sem esse erro.
- Ativação futura manual exige admin com segundo fator, teste válido da versão atual (24h) e RPC auditado existente. Cartão não suportado.

Migração Lovable `drizzle/migrations/0017_lunarpay_pix_gateway.sql`: somente os dois CHECKs e ramo api_key; nenhuma configuração/credencial/seleção/validação/ativação foi escrita. Não houve chamada real de cobrança ou publicação.

Testes mock de contrato, painel, catálogo, ativação, lock concorrente, timeout, persistência, polling, divergências e callback. Validação visual real depende do segundo fator da sessão administrativa; conexão real depende de credenciais e ação manual do lojista.
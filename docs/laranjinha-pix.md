# Laranjinha — Pix

Integração adicional ao cadastro de gateways da loja. Não muda os outros adaptadores nem seleciona a Laranjinha automaticamente. O checkout reutiliza o QR Code, o botão de copiar Pix e a consulta de status existentes.

## Configurar no painel

1. Acesse a loja correta em **Pagamentos → Gateways Pix → Laranjinha → Conectar**.
2. Informe a **Chave secreta da API** (`sk_live_...`) e o **Segredo do webhook**, obtidos em **Integrações** no painel da Laranjinha. A chave pública `pk_live_...` não funciona para criar cobranças.
3. Copie o **Aviso de pagamento (webhook)** mostrado no formulário. Cadastre a URL completa na Laranjinha, inclusive `?store_id=...`, com o evento `sale.paid`. `sale.created` também pode ser enviado; ele não confirma pagamento. `med.updated` é ignorado por esta integração de cobrança.
4. Salve as credenciais e use **Testar conexão**. O teste faz somente `GET /me`: não cria cobrança nem consulta saldo. Uma validação aprovada não comprova recebimento de dinheiro.
5. Quando desejar passar as novas cobranças para a Laranjinha, use **Ativar para novas cobranças**. A ativação exige teste aprovado para a versão atual das credenciais, válido por 24 horas, e fica registrada no histórico. Até essa ação, o gateway atual continua selecionado. Pedidos anteriores continuam sendo consultados no provedor original.

Só há um endpoint documentado, usado no servidor:

`https://mqvdjjbkjglaimbnpcer.supabase.co/functions/v1/api-proxy`

## Segredos e variáveis

O contrato fornecido chama a chave de `LARANJINHA_API_KEY` e o segredo de assinatura de `WEBHOOK_SECRET`. Nesta aplicação com múltiplas lojas, os equivalentes ficam no cadastro privado da própria loja: `secret_data.api_key` e `secret_data.webhook_secret`. **Não é necessário configurar variáveis globais de ambiente para este adaptador.** Usar um segredo global como fallback poderia cobrar em uma conta de outra loja. O servidor resolve os segredos pelo par loja/provedor.

O cadastro é protegido pelas verificações administrativas e autenticação de dois fatores existentes. Após salvar, a leitura administrativa devolve somente marcadores de preenchimento; os valores não voltam ao navegador. A chave não aparece em checkout, DTO público, logs ou repositório. Nunca envie credenciais por chat nem use prefixo `VITE_`.

## Confirmação e retentativas

- Valor em centavos vem do pedido calculado no servidor, incluindo desconto Pix e frete: entre 100 e 10.000.000 centavos. Nome e CPF válido são obrigatórios. A referência carrega os IDs do pedido e da loja.
- Novas cobranças usam a janela de 30 minutos da loja, limitada por `expires_at` quando a Laranjinha retorna um prazo menor. A data final é salva uma vez; recarregar não reinicia nem prolonga a validade real do Pix.
- `POST /charges` não tem idempotência documentada. Cada pedido recebe uma trava antes do envio; timeout, rede, resposta inválida ou erro incerto mantêm a geração bloqueada. A integração nunca repete automaticamente esse POST nem inventa `Idempotency-Key` para cobrança. Em caso incerto, confira a transação no painel do provedor antes de uma decisão operacional. Um webhook pago validado pode recuperar a referência mesmo quando a resposta de criação se perdeu.
- O webhook exige HMAC SHA-256 de `<timestamp>.<corpo bruto>`, com comparação constante, timestamps correspondentes nos dois cabeçalhos e tolerância de cinco minutos, inclusive para datas futuras. Não aceita assinatura ausente. O corpo não é reserializado.
- Somente `sale.paid` inicia confirmação. O servidor consulta novamente `GET /charges/:id` e compara status, transação, valor, pedido e loja. Polling usa a mesma confirmação; resposta do navegador ou evento de QR gerado nunca libera um pedido.
- A função privada `confirm_laranjinha_payment` trava o pedido e confirma junto com o recibo `X-Laranjinha-Delivery` na mesma transação. Reentregas não repetem a transição. Pedidos cancelados/reembolsados não voltam a pagos, e nenhum pedido de outro gateway é alterado. Os fluxos existentes de pós-pagamento mantêm seus próprios controles de repetição.
- Resposta concluída recebe 2xx. Indisponibilidade/latência excessiva devolve 503 em até 12 segundos, permitindo reentrega sem reconhecer trabalho incompleto. A tabela de recibos não contém CPF, dados do cliente, segredos ou corpo do webhook; RLS e permissões limitam o acesso ao backend privilegiado.
- As três chamadas à API usam `redirect: "manual"` e recusam respostas 3xx, mantendo a chave no host documentado. O servidor de produção usa Workers, que não implementa `redirect: "error"`. Erros de rede/timeout não são apresentados como chave inválida. No painel, credenciais salvas ou um teste falho não exibem a Laranjinha como conectada.

## Verificação

`npx vitest run src/lib/payments/laranjinha*.test.ts src/lib/store-payments-activation.test.ts`

Os testes simulam a API, HMAC, recibos, chamadas concorrentes, resposta incerta, valor/loja divergentes e corrida entre criação e webhook. Não utilizam chaves reais nem movimentam dinheiro. A migração foi aplicada por Lovable, com verificação das permissões privadas e das capacidades dos provedores anteriores.

Sem suas credenciais, não é possível validar a conta real nem um recebimento de ponta a ponta. Depois de configurar e escolher a ativação, valide um pedido controlado, confira o QR/valor/recebedor no banco e a confirmação na loja e no provedor. Não há sandbox documentado; um pagamento efetuado nessa etapa é real. Nenhuma função de saque, consulta de saldo ou troca automática de gateway foi incluída.

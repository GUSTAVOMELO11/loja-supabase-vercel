# CrazyPay Pix

## Contrato conferido
- Documentação: https://painel.crazypay.app/docs; bundle público `33f9fb2643976564.js` conferido em 2026-11-21.
- Base: `https://api.hiso.com.br`; Basic Auth `base64(public_key:secret_key)` apenas no servidor. Ambas as chaves são privadas por loja.
- Teste manual: `GET /v1/company`, sem cobrança; usa a validação versionada e a ativação auditada existentes.
- Criação: um único `POST /v1/payment-transaction/create`, com valor/itens em centavos, `payment_method: pix`, cliente, validade e metadata de pedido/loja/provedor.
- Resposta: `{success:true,data:{id,amount,payment_method,status,pix:{qr_code,url,expiration_date,e2_e}}}`. `qr_code` é copia e cola, não imagem. A apresentação existente gera a imagem.
- Consulta: `GET /v1/payment-transaction/info/{id}`; aceita objeto direto ou envelope data, valida ID, Pix, valor inteiro, metadata e associação persistida. Somente PAID confirma com update condicional e tracking existente.

## Segurança e limites
- Não há garantia oficial de idempotência ou consulta por referência: timeout, redirecionamento, HTTP ambíguo, resposta divergente e falha de persistência mantêm bloqueio durável. Nunca repetir o POST automaticamente; requer conciliação manual nesses casos.
- Recusas HTTP definitivas retornam um diagnóstico técnico limitado ao status e a nomes de campos e termos de listas fixas. Nenhum texto bruto, chave ou dado de cliente do retorno do provedor é exposto. Esse metadado não altera a mensagem visual nem libera recusas ambíguas para repetição.
- Não foi criado callback. O PascalCase Id/Status documentado não prova pagamento; esta integração usa o polling autenticado existente e não envia postback_url.
- `shipping.fee` é documentado como number, mas sem unidade. No checkout CrazyPay, o frete já integra o valor dos itens antes de chamar o adaptador: produtos + frete − desconto Pix = total salvo = valor do único Pix. Assim, título e estrutura seguem o envio que já funciona com frete gratuito, e `shipping.fee` é zero com o endereço real preservado. O pedido e o resumo do checkout continuam discriminando os itens e o frete. Outros provedores mantêm sua divisão anterior. Para chamadas diretas do adaptador que ainda separem frete em centavos, o fallback agrupa esse valor no item do pedido, sem presumir a unidade nativa.
- Nenhuma credencial, configuração, validação ou ativação CrazyPay foi gravada nesta tarefa; nenhum pedido, cobrança ou publicação.

## Verificação
- Migração aplicada pelo Lovable: `drizzle/migrations/0015_crazypay_pix_gateway.sql`.
- CHECKs validados; CrazyPay requer public_key/secret_key e suporta apenas Pix. Capacidades antigas, funções de ativação/registro/salvamento, ACLs e RLS preservadas.
- Hashes completos dos seletores ativos antes/depois coincidem; FreePay permanece ativo na loja indicada.
- 221 testes passaram em 20 arquivos, incluindo criação, concorrência, bloqueio de ambiguidades, consulta divergente, polling, catálogo, ativação, ações do painel com mocks e regressões dos demais gateways.
- Compilação automática OK. Verificação visual real do painel ficou bloqueada pelo segundo fator da sessão disponível; não foi contornado. Conexão real não executada por ausência deliberada de credenciais.

## Correção de fretes pagos
- Reproduzido o bloqueio local dos fretes cadastrados de R$ 14,90 e R$ 17,90 antes de qualquer POST; a mensagem não era uma recusa da CrazyPay.
- Testes automatizados do adaptador e do fluxo real `createPixCharge` cobrem os três fretes da loja, desconto Pix, soma exata, persistência do total e reabertura sem gerar outra cobrança. Nesses testes, a rede do gateway é simulada.
- A correção não altera fretes cadastrados, credenciais, ativação, pedidos existentes, outros gateways ou as travas de concorrência e confirmação.

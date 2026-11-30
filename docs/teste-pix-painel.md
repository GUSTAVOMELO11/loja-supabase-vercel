# Teste de Pix no painel de gateways

Em **Pagamentos**, cada gateway Pix configurado tem **Testar Pix** junto de **Testar conexão**. Os nomes dos gateways e a ativação continuam nos controles existentes.

O administrador informa seus dados legítimos uma vez, incluindo endereço, valor do produto e frete. **Salvar dados do teste** grava um perfil privado por loja. **Gerar Pix de teste** envia uma solicitação ao adapter do gateway escolhido, usando suas credenciais e ambiente salvos. O total inclui o frete uma única vez. O teste funciona também para um gateway configurado que ainda não esteja selecionado no checkout.

O resultado mostra a referência `TESTE-PIX-<uuid>`, a transação, o QR Code, o copia e cola e o prazo absoluto salvo. Quando houver recusa, mostra o status HTTP, a descrição de erro do gateway e os campos reconhecidos. Credenciais e identificadores sensíveis são ocultados; o corpo completo da resposta não é exposto. Uma validação local é identificada como anterior ao envio. O painel aponta um problema de CPF, e-mail ou telefone somente quando existe um campo correspondente no retorno.

**Testar conexão** permanece uma consulta de credenciais, sem criar uma cobrança. **Gerar Pix de teste**, em produção, cria uma cobrança real no gateway. Não é necessário pagá-la para verificar se a geração funciona. Se ela for paga, **Atualizar resultado** consulta o gateway e registra o resultado exclusivamente no teste administrativo.

## Isolamento e prevenção de duplicidade

- Os perfis e tentativas ficam em `store_pix_test_profiles` e `store_pix_tests`, com RLS e privilégios apenas de `service_role`. O navegador acessa funções protegidas por JWT verificado, MFA `aal2`, papel administrativo vivo e loja explícita.
- Não são criados pedidos, eventos de venda, campanhas de recuperação, conversões ou alterações de ativação/credenciais. Os callbacks de pedidos não encontram uma ordem associada à referência do teste.
- O UUID é a chave idempotente da tentativa. Uma repetição da mesma requisição lê a tentativa existente. O índice único parcial por loja/gateway bloqueia outro envio enquanto houver `creating` ou `uncertain`, inclusive entre abas.
- Timeout, erro de rede, resposta divergente, falha de persistência após o envio ou resposta inconclusiva mantêm a trava. Ela não expira automaticamente. **Atualizar resultado** consulta a tentativa existente, sem reenviar sua criação. Uma tentativa sem identificador de transação exige conferência no painel do gateway antes de resolução administrativa.
- A consulta usa o gateway, ambiente, versão e transação originais. Uma mudança de credenciais ou um valor/referência divergente impede atualizar o resultado.
- O prazo é calculado uma vez na geração usando a regra compartilhada do checkout e respeitando um prazo nativo menor. Reabrir ou consultar o teste não reinicia o cronômetro.

## Validação da implementação

Os testes cobrem autorização, isolamento entre lojas, perfis inválidos, edição concorrente, idempotência, concorrência de abas, retorno real de validação, rede/HTTP ambíguos, persistência falha e consulta divergente. Todos os 17 adapters Pix são exercitados com `fetch` simulado. Os testes de interface e a prévia de navegador usam respostas simuladas e não enviam cobranças reais.

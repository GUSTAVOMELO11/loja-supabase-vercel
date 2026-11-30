# Assistência técnica na Página inicial e nos produtos

O Editor Visual → Página inicial → Localizar Assistência Técnica → Opções de atendimento permite ativar o fluxo por CEP, editar o link HTTPS do fornecedor, os textos dos dois cartões e as linhas do formulário. Desativar o fluxo recupera a apresentação anterior. Somente as instâncias existentes da loja Praxis aprovada recebem o padrão uma vez; escolhas posteriores, URLs apagadas e outras lojas são preservadas. A seção da Petit recebe uma cópia inicial do modelo atual da Página inicial, no mesmo lugar e com o mesmo ID. `home_model_version: 1` preserva edições seguintes; restaurar um rascunho antigo também aplica essa cópia. Novas seções de assistência no produto partem do modelo da Página inicial e guardam configurações independentes. No catálogo: Produtos → produto → Detalhes do produto → Localizar Assistência Técnica. O mesmo painel permite editar aparência, textos, URL da rede, linhas e disponibilidade de chamados.

Buscar valida o formato do CEP e abre as opções dentro da seção. Não é uma consulta geográfica e não afirma que encontrou um posto. Consultar rede abre o endereço informado em outra aba, sem acrescentar CPF, CEP ou outros dados ao link e sem enviar um Referer. O formulário não é enviado ao fornecedor.

## Persistência sem migração

O servidor utiliza a integração Supabase/Lovable Cloud já configurada (`SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`). A primeira solicitação válida cria automaticamente o bucket **store-service-tickets**, privado, pela API oficial de Storage. Não há tabela nova, alteração de esquema, SQL, chave adicional ou dependência do plugin Lovable. O cliente com service role continua importado somente nos handlers do servidor.

Estrutura privada:

- `<store_id>/tickets/<request_id>.json`: chamado completo e imutável, publicado somente depois dos três anexos.
- `<store_id>/attachments/<request_id>/<attempt>-<kind>.<ext>`: documentos daquela tentativa, sem nome/CPF no caminho.
- `<store_id>/states/<request_id>.json`: situação e última alteração administrativa.
- `<store_id>/limits/<UTC-hour>/<HMAC-IP>-<slot>.json`: três reservas por hora e loja, criadas atomicamente com upsert falso. O IP não é guardado em texto; o HMAC usa a chave que já fica no servidor.

Não criar policies de leitura ou gravação para anon/authenticated neste bucket. Não torná-lo público e não reutilizar product-images. O código rejeita um bucket com o mesmo nome que esteja público. Políticas genéricas de Storage que tenham sido adicionadas fora deste repositório devem também excluir este bucket. O funcionamento da criação depende das permissões normais da service role já usada pelos outros recursos do site; erros são exibidos, nunca convertidos em sucesso.

## Acesso e envio

O servidor verifica loja ativa, seção publicada/visível, fluxo ligado, abertura de chamados habilitada e linha de produto antes de guardar arquivos. No produto, exige também seu UUID, pertencimento à loja e status ativo; só aceita a instância que a página pública pode mostrar. A instância personalizada substitui a padrão para evitar duplicação. O UUID do produto é opcional no JSON privado do chamado; o fluxo da Página inicial permanece compatível. Valida CPF, CEP, data, textos, tamanho, MIME permitido e assinatura inicial do arquivo. Nota fiscal aceita imagem/PDF até 8 MB; etiqueta aceita imagem até 8 MB; relato aceita imagem até 8 MB ou vídeo até 25 MB. Não são aceitos SVG/HTML. Há honeypot e limite persistente por IP/loja, independente da instância do worker; isso é uma barreira básica contra abuso, não um CAPTCHA.

Um UUID aleatório em memória garante repetição do envio sem criar outro chamado após falha de conexão. A resposta pública contém somente o protocolo. Os dados pessoais não vão para URL, localStorage, analytics ou logs da aplicação. Erros mantêm o formulário aberto e não confirmam recebimento. Não há disparo de e-mail nem promessa automática de prazo de resposta. A prévia nunca envia chamados. Dentro do formulário de edição do catálogo, a busca e o formulário usam contêineres sem formulários HTML aninhados, sem salvar o produto por acidente.

Painel → Assistência técnica (`/admin/assistencia?store_id=...`) lista 20 por página, abre detalhes, altera Novo/Em análise/Concluído e permite abrir anexos. Todos os handlers privados exigem o middleware de JWT/AAL2, papel admin vivo e acesso à loja selecionada. Leituras e caminhos são sempre limitados ao UUID dessa loja. O detalhe não devolve hashes internos. Links de download são assinados por 60 segundos, emitidos apenas após nova verificação do chamado, loja e tipo do anexo.

## Operação

A publicação do código no Lovable disponibiliza os handlers; publicar o rascunho do tema salva a escolha do editor. Não é necessária uma edição manual no banco. A persistência real no Cloud deve ser conferida após publicar com um chamado de teste autorizado e arquivos de teste, sem documentos pessoais reais de terceiros. As verificações automatizadas usam exclusivamente Storage simulado.

JSON privado em Storage atende uma caixa de chamados de volume moderado; a listagem faz leituras limitadas por página e não possui busca relacional. Chamados completos e seus anexos são duráveis até exclusão administrativa/operacional do armazenamento. Na manutenção do bucket, remover reservas de limits antigas (por exemplo, após sete dias) e uploads incompletos antigos que não sejam referenciados por nenhum ticket. Nunca apagar anexos só porque uma requisição expirou: a gravação pode ter sido concluída. Definir a retenção dos documentos de acordo com o atendimento da loja; não há exclusão automática de chamados implementada.

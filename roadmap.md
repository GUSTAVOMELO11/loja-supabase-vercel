# Roadmap

## Velocidade da loja
- [x] Carrinho/checkout leem apenas campos de compra; checkout omite páginas editoriais da loja e inicia leituras de produto/loja em paralelo, mantendo dados operacionais.
- [x] Banner usa fonte por dispositivo sem baixar a outra imagem; prévia explícita do editor mantém sua imagem independentemente da largura.
- [x] 82 testes passaram e home → produto → carrinho → checkout conferidos em 393/1280 px; preços 146,00 e Pix 138,70 intactos. Uma imagem de banner por dispositivo; resposta de loja no checkout caiu de 214.822 para 74.215 bytes sem compressão. Sem publicação/cobranças; ganho em velocidade real aguarda publicação e novas medições. Erros do SDK em localhost:3001 são próprios do ambiente local, não alterados.

## Dois pixels UTMify no navegador
- [x] Separar o lead da dashboard adicional e preservar o ID de cada cópia durante consultas assíncronas; script de UTMs e APIs de vendas intactos.
- [x] 30 testes passaram; Chromium com script oficial e respostas simuladas confirmou PageView dos dois IDs na home, produto, F5 e checkout, duas inicializações Meta de IDs fictícios e leads separados, inclusive IP atrasado 3s; nenhum erro. Não comprova todos os cliques, carrinho ou recebimento real; sem venda/evento real/publicação. Build OK.
- [ ] Recebimento real nas duas dashboards e política de consentimento: dependem de confirmação externa e escolha do lojista; não atestados por testes simulados.

## APIs por dashboard UTMify
- [x] Campo privado por pixel adicional; credenciais existentes e script de UTMs compartilhado preservados. Migração 0018 aplicada, RLS/ACL verificados.
- [x] Envio independente por dashboard, 67 testes simulados aprovados e compilação OK; nenhuma credencial inserida, venda enviada ou publicação executada.
- [ ] Conferência visual e salvar/reabrir no painel real bloqueados pelo segundo fator em /auth; não contornado. O lojista cadastra a API de cada dashboard manualmente.

## LunarPay Pix
- [x] Catálogo/painel, contrato e polling por external_id persistido, lock durável e QR local integrados; sem callback ou reenvio ambíguo.
- [x] Migração 0017 aplicada/verificada; 314 testes mock/regressão aprovados em 27 arquivos, build OK. Hashes de seletores/configurações/validações/histórico iguais; sem credenciais, cobrança, ativação ou publicação.
- [ ] Conferência visual real bloqueada pelo segundo fator na preview (/auth, “Confirme seu acesso”); não contornado. Conexão real depende de credenciais e ação manual do lojista. Reconciliação sem pix_id persistido fica bloqueada por associação não verificável no contrato.

## Celestefy Pix
- [x] Opção independente adicionada, contrato Pix e confirmação por UUID/snapshot de criação autenticada; POST ambíguo bloqueado, callback não exposto.
- [x] Migração 0016 aplicada e verificada: seletores, configurações, validações e histórico com hashes idênticos; sem credenciais, ativação, cobrança ou publicação. Testes mock executados.
- [ ] Conferência visual real bloqueada pelo segundo fator na preview (/auth, “Confirme seu acesso”); não contornado. Conexão real depende de credenciais e ação manual do lojista.

## CrazyPay Pix
- [x] Contrato oficial conferido; catálogo/adaptador Pix, criação com bloqueio durável e confirmação autenticada pelo polling existente, sem callback.
- [x] Migração 0015 aplicada: CHECKs validados, capacidades/ACL/RLS preservadas e hashes dos seletores ativos idênticos; zero configurações, validações ou ativações CrazyPay.
- [x] 221 testes passaram (20 arquivos), incluindo ações do cartão central com mocks; compilação OK, sem credenciais, cobranças ou publicação. Frete pago aguarda confirmação da unidade oficial shipping.fee; gratuito suportado.
- [ ] Conferência visual real do painel: bloqueada pelo segundo fator da sessão disponível; não contornado. Conexão real depende de credenciais e ação manual futuras do lojista.

## Políticas personalizadas do checkout
- [x] Cadastro independente com nome, texto simples, visibilidade, ordenação e remoção; sem destinos ou textos automáticos.
- [x] Prévia autenticada confirmou cadastro, ordem, ocultação, remoção, salvar/reabrir e pop-ups mobile/desktop com rolagem, Esc, Enter e retorno do foco; 29 testes confirmaram dados, quantidade, total e etapa preservados. Rascunho temporário restaurado, sem publicação ou cobranças.

## Rodapé editável do checkout
- [x] Referência reproduzida com logo cadastrada, dados da própria loja, ícones SVG, pagamentos habilitados e destinos com conteúdo; sem WhatsApp ou razão social inventados.
- [x] Grupos recolhíveis no item existente, cinco controles de estilo e persistência por loja no fluxo visual; edição imediata e F5 confirmados no editor autenticado, rascunho de teste restaurado.
- [x] 45 testes passaram; celular 320/393 e computador 1280 sem cortes, erros ou pedidos/cobranças; capturas entregues e compilação OK. Não publicado. Trocas e devoluções / Fale conosco não têm destino e permanecem ocultos com pendência no editor.

## Tipografia dos campos pela referência mobile
- [x] Fonte pública da referência identificada como Inter; rótulos e dados separados no Estilo geral, sem alterar resumo, títulos, cores ou pagamentos.
- [x] Comparação na mesma largura do campo entregue; 28 testes, celular 320/393 e computador 1280 confirmaram estados vazios/preenchidos/foco/erro/autofill, entrega e cartão, sem cortes/erros/pedidos. Controles privados persistiram após F5 e resumo manteve 15px; rascunho temporário restaurado, nada publicado.

## Tipografia do checkout baseada no resumo
- [x] Medidos Arial, título 15/700/1.3, conteúdo 14/503/1.45, secundário 12/503/1.4, auxiliar 10/503/1.4, preço 12/503/1.4 e total 17/800/1.3; resumo manteve todas as métricas renderizadas.
- [x] Controles compartilhados por função (fonte, tamanho, peso, altura de linha) no Estilo geral; resumo excluído das edições, herança legada preservada.
- [x] 73 testes passaram; fluxo real 320/393/800/1280 sem overflow, erros ou pedidos/cobranças; editor autenticado confirmou etapas, cartão inline, Pix privado e persistência após F5. Rascunho temporário restaurado, sem publicar. Página Pix real não criada para evitar cobrança.

## Selos independentes no checkout
- [x] Separar controles Pix/cartão com padrões ativado/desativado e persistência no JSON visual da loja.
- [x] 37 testes passaram; quatro combinações verificadas no editor autenticado em celular/computador, salvamento e recarga preservaram preferências separadas. Condições reais e totais intactos; compilação OK, rascunho de teste restaurado. Publicação real não executada; schema de publicação e renderização compartilhada validados sem pedidos/cobranças.

## Espaçamento do Banner principal
- [x] Laterais, topo e base por dispositivo adicionados na seção Banner principal, preservando padrões e imagens proporcionais; base usa um único espaço com o texto rolante.
- [x] 28 testes passaram; editor autenticado confirmou laterais 0px, topo 0→2px, base 0→2px, celular/computador e persistência após F5. Rascunho de teste restaurado; nada publicado.

## Distância do Texto rolante ao banner
- [x] Ajuste 0–40px e ação Colar no banner por dispositivo disponíveis nos modos simples e avançado; ausente mantém 20px e publicação segue explícita.
- [x] 10 testes passaram; editor autenticado confirmou 20→0→2px no celular, computador independente 20→0px, modo simples 0px e persistência após salvar/reabrir. Rascunho de teste restaurado; nada publicado.

## Páginas da Loja
- [x] Central acima de Condições de Pagamento, lista/pesquisa e edição ampla; criação, texto rico, salvamento privado e F5 verificados no editor autenticado.
- [x] Integradas Privacidade, Reembolso, Entrega, Termos e Rastrear Pedido sem duplicar ou alterar conteúdos/URLs; criação visual, SEO e publicação individual com confirmação própria.
- [x] IDs estáveis no cabeçalho/rodapé, resolução pelo slug atual e URLs por loja; exclusão/ocultação protege vínculos publicados e rascunho atual.
- [x] Testes de isolamento, slugs, conteúdo seguro e publicação individual; seletores existentes e rastreamento conferidos, desktop/celular sem overflow. Rascunho temporário removido; zero páginas publicadas. Publicação real, navegação em página nova publicada e consulta com código recebido aguardam autorização/domínio de e-mail; não exercitadas em produção.

## Compra direta pela barra fixa
- [x] Auditado: BuySheet era aberto incondicionalmente nos botões atuais; preservado para seleção do carrinho/cards e páginas legadas. Sem limpeza geral ou conflitos adicionais comprovados de CSS/redirecionamentos.
- [x] Confirmação existente extraída e compartilhada pelos botões principal/fixo; seleção/quantidade reais, sem alterar barra, catálogo, checkout ou pagamentos. Corrigida precedência da quantidade explícita ao abrir o seletor legítimo.
- [x] Celular 393×852 e desktop 1280×900: barra → checkout sem janela antiga; câmera 2×97 e Mini Petit Preto/220V 2×137,90, total 275,80 e Pix 256,49; carrinho correto, uma gravação por clique, sem erros. Botão principal está oculto na configuração pública e foi exercitado em testes dos modelos. Checkout continua exibindo IDs das opções (preexistente, preservado). Sem publicação, pedido ou cobrança.

## Indicador e sincronização de variantes
- [x] Aparência e fontes interligadas por padrão: títulos/opções, cores/estados e indicador; modelos e dimensões de imagem/botões mantidos por grupo. Editor autenticado confirmou Inter nos dois títulos/opções, 18px e indicadores iguais, F5 e desligamento explícito; rascunho de teste restaurado, sem publicar.
- [x] Cores do círculo/check acompanham todos os indicadores ativos ao editar; opção de desvincular preserva ajustes individuais. 53 testes passaram; editor autenticado confirmou amarelo em Cor e Voltagem, atualização imediata, F5 e desvinculação. Rascunho de teste restaurado; sem publicação ou alteração operacional.
- [x] Indicador circular configurável por grupo (cor, check, tamanho, espessura, quatro cantos, deslocamentos), fundos sólido/transparente/translúcido e opção de desinterligar bordas. Sem mudar configurações publicadas.
- [x] Conectada galeria ao variantImage existente, com fallback de imagem e combinações inexistentes bloqueadas; limpeza explícita permite navegar catálogos esparsos. 70 testes passaram; navegador autenticado confirmou quatro escopos do indicador, fundos, celular/desktop, foto real Preto + 220V, compra/carrinho e F5. Fluxo público chegou ao checkout com IDs reais preservados e foto preta; o checkout ainda mostra IDs em vez de nomes (preexistente, fora do escopo). Nenhum pedido/cobrança/publicação, rascunho de teste restaurado; conclusão de pagamento não executada por proteção à produção.

## Variantes do produto
- [x] Criar seção independente próxima de Quantidade/Compra e pagamento; transferir visibilidade, cores, bordas, raio, altura e texto, preservando os campos Vision antigos como fallback e o visual público sem configuração nova.
- [x] Três modelos por grupo real; novos controles de estados, fontes herdadas/manuais, títulos, imagens, dimensões, grade, alinhamento e contêiner por dispositivo. 85 testes passaram; editor autenticado confirmou modelos, borda 3px, Inter 17px, F5, Cor Preto + Voltagem 220V e abertura das ações de carrinho/compra com seleção correta. Prévia sem rolagem nas variantes em 390px e desktop; rascunho de teste descartado e nada publicado. Finalização do carrinho/checkout com nova aparência não executada para não gravar estado de compra nem criar pedido.

## Herança de tipografia
- [x] Corrigir famílias por função, fontes locais e marcação de preços sem alterar tamanhos/pesos.
- [x] 87 testes passaram; celular e desktop confirmaram títulos/textos herdados, Poppins manual preservada e preços da barra. Editor autenticado confirmou troca imediata para Montserrat e persistência após F5; configuração original restaurada, rascunho de teste descartado e nenhuma publicação.

## Barra Fixa de Compra
- [x] Barra existente refinada; controles de aparência, ação e dispositivos adicionados a Compra e pagamento, com preços/seleção reais.
- [x] 51 testes passaram; editor autenticado validou texto/fonte imediatos, ocultação e F5. Celular sem rolagem horizontal, barra desktop conferida e compra abriu opções reais. Rascunho do navegador de teste descartado, sem publicação/cobrança. Carrinho reutiliza callback existente; fluxo completo do carrinho não exercitado. Há rolagem lateral preexistente no conteúdo desktop fora da barra, não alterada neste escopo.

## Controles da página inicial
- [x] Reproduzir conflito: Central de Fontes aplica 23 px apesar de seção configurada em 21 px; priorizar tamanho local do título/subtítulo sem alterar a fonte global.
- [x] Auditoria dos controles existentes: corrigir o mesmo conflito em benefícios e assistência da home, fonte de CTAs como links e rotação de banners por dispositivo. Prévia testou 12/40/64/28 px, subtítulo 32 px, cores, alinhamento, visibilidade, espaçamentos, carrossel, F5 e banners mistos mobile/desktop; 77 testes passaram. Rascunho original restaurado, sem banco/publicação; compra real não executada e upload usa fluxo existente.

## Página de criação e edição de coleções
- [x] Substituir modal por tela ampla compartilhada, com capa equilibrada e ações acessíveis; preservar os rascunhos e isolamento.
- [x] Criação, edição, associação e F5 verificados no editor autenticado; 393/768/1024/1366 sem rolagem lateral e ações acessíveis. Upload/substituição/remoção verificados com envio simulado para não gravar arquivos de teste na loja; rascunho restaurado e nenhuma publicação.

## Erro ao salvar produto / aparência
- [x] Limpar referências de produto excluído nas coleções da Praxy, preservando os demais dados.
- [x] Corrigir publicação de rascunhos antigos e limpar referências ao excluir produtos; testar isolamento e salvamento autenticado. Salvar confirmou “Produto salvo.” e o produto reabriu após F5; publicação testada sem alterar a aparência pública.

## Novo Checkout (rascunho, sem ativar)
- [x] Cadastro real de cupons por loja (painel + validação no servidor).
- [x] Produto extra (Oferta adicional) e cupom aceitos no pedido, conferidos no servidor; Pix/cartão com o mesmo valor.
- [x] Checkout novo em endereço de teste só para administrador, três etapas, Pix e cartão reais.
- [x] Nova página Pix no visual da referência (código real, prazo real, confirmação real).
- [x] Editor Visual › Compra › Novo Checkout com 13 seções (Conteúdo/Estilo/Avançado) e prévia sem cobranças.
- [x] Testes (cupons/extras) e verificação no celular e no editor.
- [ ] Ativar para clientes — aguarda autorização do usuário (trocar CHECKOUT_PATH). Pedido real com cupom/oferta ainda não testado para não gerar cobrança.

## Novo carrinho
- [x] Renomear a página do editor para "Carrinho" e retirar o carrinho antigo dela, deixando-a vazia.
- [x] Carrinho Lateral Clean implementado como modelo opcional no Editor Visual (Carrinho), com prévia e personalização; testado em celular/desktop e no editor. Ativação na loja depende de o usuário escolher e publicar.

## Benefícios com ícones
- [x] Criar seção opcional independente com seis exemplos, edição individual, ícones existentes, ordenação e estilos.
- [x] 24 testes passaram; editor autenticado validou inclusão, edição individual, busca de ícones, cores, ordenação, visibilidade, exclusão, F5 e colunas desktop sem alterar mobile. Sem erros ou rolagem horizontal; rascunho de teste descartado, sem publicar.

## Indicadores de Coleção em Destaque
- [x] Adicionar barras configuráveis por seção/dispositivo ao carrossel existente, com posições reais do Embla e rascunhos preservados.
- [x] 20 testes passaram; prévia autenticada validou clique, arraste, setas, autoplay, cores, F5, grade/carrossel e mobile/desktop sem rolagem horizontal. Cinco produtos com dois visíveis geraram quatro posições reais. Sem publicação ou alteração de dados comerciais.

## Terceira versão de Cabeçalho
- [x] Adicionar layout inspirado na referência e controles na seção existente, sem substituir modelos ou publicar.
- [x] Validar seleção, busca, menu, aparência mobile/desktop e preservação dos modelos anteriores.

## Ajuste da Lista de Coleções
- [x] Reutilizar ícones, editar nomes e destinos por card e preservar o visual e os modos por dispositivo.
- [x] Ocultar/excluir seções opcionais com confirmação, sem apagar cadastros; proteger cabeçalho e rodapé.
- [x] 24 testes passaram; prévia autenticada validou ícones, nomes, ordem, modos por dispositivo, ocultação, F5, confirmação e mobile, sem publicar nem alterar dados comerciais.

## Seções modulares de coleções
- [x] Adicionar Vitrine de Coleções e Coleção em Destaque no editor existente, com identificadores e propriedades independentes.
- [x] Reorganizar seções e cards por arrastar, mantendo cabeçalho/rodapé protegidos e a ordem da prévia/publicação.
- [x] Configurar texto, imagens/ícones, estilos, grade/lista/carrossel e apresentações por dispositivo.
- [x] Conectar coleções/produtos reais e páginas públicas por loja, sem modificar operações comerciais.
- [x] Validar rascunhos, F5, duplicação, navegação e renderização mobile/desktop; 19 testes passaram, carrossel e página real conferidos sem publicar. Publicação em produção não executada por proteção solicitada.

## Ativação Wappi Brasil
- [x] Persistir o resultado do teste por loja e versão das credenciais, sem alterar chaves; teste real Wappi aprovado e preservado após F5.
- [x] Disponibilizar ativação Pix/cartão após validação válida, com troca e histórico imutável na mesma transação e bloqueios específicos.
- [x] 57 testes passaram; painel autenticado desktop/mobile, aprovação persistente, botão habilitado e confirmação conferidos. Cobranças reais continuam desativadas: ativação final depende da confirmação do usuário; nenhuma chave ou pedido alterado.

## Isolamento multiloja
- [x] Reproduzido: Editar loja da Dona de Casa abria Praxy; corrigido com store_id na URL e carregamento isolado do editor.
- [x] Catálogo, importação, criação, leitura, edição, exclusão, ações em massa, avaliações e recuperação Pix filtrados e validados por loja; caminhos antigos sem seleção voltam ao seletor. Nenhuma migração ou cópia de credenciais.
- [x] 36 testes passaram; navegador autenticado confirmou ambas as lojas, atualização, alternância, pedidos/Pix separados, publicação reversível na Dona de Casa sem modificar Praxy, cadastro e exclusão de produto temporário. Novas lojas verificadas por teste automatizado, sem criar loja extra em produção.
- [ ] Prévia transacional isolada — bloqueada: modelos existentes dependem do checkout global do navegador; prévia de pagamento desabilitada no editor para não mostrar outra loja. Checkout público preservado.

## Trocar loja
- [x] Corrigir perda temporária do tema ao voltar à seleção de lojas; reprodução com carregamento lento mostrou perda antes da correção e nenhuma depois, mantendo conteúdo e fundo escuro até a seleção abrir.

## Refinamento visual do painel
- [x] Refinar barra lateral, cartões e controles com contorno amarelo e animações suaves, preservando funções, loja pública e Editor Visual; navegação, pop-up, computador, celular e movimento reduzido conferidos sem erros.

## Informações da loja
- [x] Adicionar botão abaixo de Recuperação PIX com pop-up da loja selecionada: nome, criação, total de produtos e vendas pagas por produto; testes e navegação autenticada desktop/mobile conferidos com dados reais (loja sem vendas).

## Pedidos por loja
- [x] Manter a loja selecionada ao abrir Pedidos e remover Todas as lojas.
- [x] Exibir histórico, situação, método de pagamento e gateway original; testes e navegação autenticada desktop/mobile passaram. Loja atual sem pedidos; detalhes de cobrança real ainda não exercitados.

## Atualização do painel
- [x] Aplicar identidade preto/dourado à seleção de lojas, menu, dashboard e pedidos.
- [x] Exibir métricas e gráficos com dados existentes e organizar contatos vinculados a pedidos, sem nova captura.
- [x] Verificar filtros, navegação, layout mobile/desktop e testes de cálculos.

## Concluído
- [x] Remover os atalhos laterais Minhas lojas e Editor Visual, preservar Editar loja vermelho e conferir o painel em computador e celular.
- [x] Página pública "Rastrear meu pedido" (/rastrear-pedido) com CPF/e-mail, código de verificação e linha do tempo de entrega
- [x] Item "Rastrear pedido" no menu lateral (aba Políticas) — adicionado à loja praxy e aos links padrão
- [x] Editor Visual: página "Rastrear pedido" (textos editáveis) e painel "Integrações de rastreamento" (Magnus listado)
- [x] Correção: loja sem `is_default` agora usa a primeira loja ativa como padrão

## Pendente (bloqueado)
- [ ] Envio do código de verificação por e-mail — bloqueado: nenhum domínio de e-mail configurado no projeto. Quando o usuário configurar o domínio (More → Emails), o envio passa a funcionar sem mudança de código.

## Auditoria de ativação de gateways
- [x] Ativação única e padronizada para todos os 13 gateways (teste salvo por loja/versão, 24h, histórico imutável, Pix/cartão conforme capacidade); caminho legado fechado; loja sem configuração de pagamentos agora ativa; motivos específicos e registro de diagnóstico sem chaves. 119 testes passaram.
- [ ] Botão "Desativar" na central não existe — aguardando decisão do usuário (desligar Pix/cartão afeta compras em andamento).

## VenusPay
- [x] Ativação segura (só Pix): teste salvo por versão das chaves (24h), troca auditada no histórico imutável, legado bloqueado, motivos exatos; 93 testes passaram. Chaves não alteradas; ativação final depende do usuário testar e confirmar.
- [x] Corrigir "tempo esgotado ou rede": endereço da API estava vazio; definido o oficial da documentação (mdjmtirsrhqrurkiqffb.../functions/v1).
- [ ] Documento do usuário pede edge functions, tabela orders e /checkout novos — já existem equivalentes nativos; não duplicar. Explicar ao usuário.

## Visual dos cartões de gateways
- [x] Cartão ativo preto #101010 com borda/brilho amarelo #FFD21F e selo "Ativo"; demais cinza vivo com texto escuro, selos "Conectado"/"Requer configuração", botão "Conectar" e ponto vermelho de erro. Somente visual; estados e ações inalterados. Conferido no navegador (desktop e celular), estado ativo simulado só na tela, sem alterar dados.

## Selo "Comprador verificado" — visualização
- [x] Botão "Mostrar selo na prévia" no Estilo das Avaliações: selo em todas as avaliações só no editor; descartado na publicação. 51 testes passaram.
- [x] Exibição compacta dos cards de avaliações: altura pelo conteúdo, mídia na mesma proporção, "Ler mais" em 5 linhas, nome logo abaixo; carrossel e lista conferidos (393/1280), sem rolagem lateral. 53 testes passaram.
- [x] Selo de avaliação visível na loja (um botão, mesmo visual lilás, texto editável), sem afirmar compra verificada. 56 testes passaram; conferido no celular.
- [x] Explicar ao usuário o que gera reputação positiva para a loja.

## Opções de pagamento na Praxis
- [x] Gatilho refinado e modal Cartão/Pix conforme referências, usando condições reais; padrões novos limitados à Praxis, sem alterar checkout ou outras lojas.
- [x] Seção própria Opções de pagamento com controles de botão/modal/abas/cartão/Pix, herança de fonte, rascunho e validação visual; sem banco ou publicação.
- [x] 35 testes passaram; navegador confirmou câmera 97,00 / Pix 90,21 e Mini Petit 137,90 / Pix 128,25, abas, fechar/ESC/fundo, 393/768/1280 sem cortes. Editor autenticado confirmou texto/auxiliar imediatos e F5; rascunho de teste restaurado, sem publicação.

## Resumo do pedido remodelado
- [x] Card branco com borda fina, cabeçalho recolhível (seta + título + "Produtos no carrinho: NN" + botão circular X), itens com foto à esquerda, nome/seletor de quantidade no centro e preços à direita (comparação riscada), linhas de valor, divisor, total com selo "NO PIX"/parcelas e selo verde de economia; visível só quando a economia existe.
- [x] Quantidades, subtotal, frete, cupom, descontos, total e economia vêm dos cálculos já existentes; nada recalculado, nenhum preço, gateway ou banco alterado.
- [x] 17 testes passaram (13 do resumo + 4 dos cartões de pagamento); navegador confirmou abrir/fechar, 1→2→1 atualizando subtotal/desconto/total/economia, Pix e cartão com linhas corretas, 393 e 1280 sem cortes e sem erros de console.
- [x] Editor autenticado (Praxis): "Mostrar selo de economia" liga/desliga o selo na prévia e "Texto do selo de economia" troca a frase na hora; rascunho restaurado, nada publicado.

## Integração da PR #1 — checkout em uma página
- [x] Conferir PR e compatibilidade com main; integrar somente arquivos de checkout.
- [x] Compra pela barra real → /checkout-v1, validação dos dados, entrega manual, edição e cartão inline/Pix conferidos em 337/393/1280 px; zero pedidos, cobranças ou erros de JavaScript. Ajustado prazo de frete longo da loja para não sobrepor o nome no celular.
- [x] 56 testes passaram e compilação OK; integrações e cálculos preservados. PR parte do mesmo commit main local/GitHub; versão salva para publicação explícita. Estado da sincronização automática não disponível ao agente; PR não foi marcada como mesclada no GitHub. Aprovação de pagamentos/3DS não exercitada para não gerar cobrança.

## Estilo geral do checkout
- [x] Centralizar controles compartilhados e preservar aparência legada com leitura compatível.
- [x] Conectar fontes, cores, dimensões e espaços às três etapas sem sobrescritas locais.
- [x] 36 testes passaram; editor privado confirmou títulos 22px nas três etapas, cards 24px, espaço interno 28px e persistência após recarregar; rascunho restaurado. Fluxo real 337/393/1280 sem cortes, erros, pedidos ou cobranças. Compilação OK; nada publicado.

## Métodos de pagamento no editor
- [x] Restaurar estilo específico compartilhado pelos cards Pix/cartão, independente dos ajustes gerais após edição explícita.
- [x] Adicionar ordem e seleção inicial independentes com compatibilidade legada e disponibilidade real.
- [x] 50 testes: escolha preservada ao editar, totais reais, desativados e ausência de métodos; editor autenticado confirmou ordem/seleção, ambos os cards com raio 6px, espaço 4px e persistência. Prévia mobile/desktop e fluxo real 337/393/1280 sem cortes ou erros; rascunho restaurado, nada publicado e zero pedidos/cobranças.

## Resumo do pedido — referência definitiva
- [x] Composição da referência e carteira SVG reproduzidas, com preços unitários, contagem real e condição Pix recebida do checkout.
- [x] 30 testes passaram; fluxo pelo carrinho, quantidade 1→2→1, Pix/cartão e recolhimento conferidos em 320/393/800/1280px, sem cortes, erros, pedidos ou cobranças. Capturas e comparação entregues; nada publicado.

## Destaque inicial de Pix no resumo
- [x] Controle visual por loja, independente da seleção e cobranças; ausente mantém comportamento anterior.
- [x] 44 testes passaram; editor autenticado confirmou ligado/desligado, etapas, cartão/Pix, celular/desktop e salvamento/recarga; ligado no rascunho testado, sem publicar ou cobrar. Rascunhos são locais: o controle inicia ligado ao abrir a seção ainda não configurada.

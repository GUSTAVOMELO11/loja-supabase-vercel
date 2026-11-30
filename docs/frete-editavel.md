# Frete editável no checkout

O preço de frete exibido é confirmado pelo servidor antes de criar um pedido. Se mudar durante a compra, o checkout solicita recarga e conferência do novo valor. Compras antigas continuam com o frete que já foi salvo no pedido.

No Editor Visual, selecione **Checkout Yever → Opções de frete → Conteúdo**. O painel permite editar título, descrição, exibição do prazo, nome da modalidade, preço em reais e prazo mínimo/máximo em dias corridos. `0,00` mantém o frete grátis. O campo monetário aceita vírgula ou ponto decimal sem interromper a digitação.

A prévia usa somente o rascunho. Nome, preço e prazo passam a valer quando o lojista publica. A regra opcional fica no JSON existente `home.shipping`, validada por `storeShippingSchema`; não há alteração de esquema do banco. O padrão anterior continua sendo Frete Expresso grátis, de 7 a 12 dias. O ID legado `gratis` é preservado para manter os carrinhos existentes.

Carrinho, checkout, seleção de compra, apresentação de entrega e contexto do atendimento usam a mesma resolução. Ao criar o pedido, o servidor lê o frete publicado da loja do produto, rejeita um ID diferente e ignora preços enviados pelo navegador. O frete é somado uma vez. Pix e cartão usam a taxa salva no pedido, inclusive quando a configuração da loja muda depois; um rascunho antigo sem o novo campo não apaga o frete publicado. No Pix, descontos elevados também podem abater parte do frete, mantendo itens positivos e a soma exata do payload.

Validação inclui valores negativos/fracionários inválidos em centavos, prazos invertidos e limites de dias, preservação de lojas sem configuração, publicação/restauração, digitação de `19,90`, grátis, adulteração de preço pelo cliente e totais dos gateways simulados. Não são criadas cobranças reais para testar.

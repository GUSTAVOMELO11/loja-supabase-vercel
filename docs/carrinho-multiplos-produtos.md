# Carrinho Clean com vários produtos

O carrinho e o checkout compartilham `loja:checkout`. `items` mantém a ordem das escolhas e `store_id` identifica a loja. Os campos antigos `slug`, `variant` e `quantity` espelham a primeira linha. Adicionar a mesma escolha soma quantidades; outras cores/voltagens permanecem em linhas próprias. Há até 20 linhas e 20 unidades por linha, limitadas pelo estoque real, inclusive estoque compartilhado entre variantes.

O servidor consulta todos os produtos na loja correta e valida opções, estoque e preços antes de criar o pedido inteiro. Um produto inválido impede o pedido parcial. O frete entra uma vez; cupom incide no subtotal conjunto; Pix respeita a prioridade individual/global/Pagamentos de cada produto. Regras iguais são agrupadas para aplicar descontos fixos e arredondar apenas uma vez, e o cupom é rateado em centavos entre os grupos.

Os itens canônicos ficam em `orders.product_snapshot.cart_items`, sem novas tabelas ou migrações. A primeira linha continua nos campos antigos; `orderExtrasCents` acrescenta as restantes, o adicional e o cupom em todos os caminhos de cobrança. Gateways recebem a linha consolidada já utilizada para cupom/adicional, com o valor exato. Tokenização, 3DS, ativação e travas de cobrança existentes são preservadas.

Confirmação, pedidos administrativos, contagem de vendas por produto, Magnus, rastreamento e atribuição consideram todas as linhas. Renovar um Pix expirado recria o carrinho inteiro e revalida preços, estoque, cupom e oferta adicional. Uma troca de cartão recusado para Pix conserva os itens e calcula as condições sobre todo o pedido.

A aparência Clean aprovada para a Praxis é preparada uma vez (`home.cart_drawer.clean_version = 1`), com fundo branco, botão vermelho e cards suaves. As opções continuam em Editor Visual → Carrinho; o marcador mantém alterações posteriores. A prévia usa apenas o produto real escolhido para teste e não modifica o carrinho ou cria cobranças.

Os testes de cobrança usam banco e gateways simulados. A atualização do código precisa ser publicada no Lovable para chegar ao site público.

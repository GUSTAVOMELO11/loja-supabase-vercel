# Pix: indicador de espera e aviso editável

Na Praxis, a página do Pix exibe o código completo, um único botão de cópia, o círculo animado com “Aguardando pagamento...” e um aviso informativo no fundo amarelo. A faixa inferior de selos começa desativada. O antigo texto “Após pagar, aguarde a confirmação nesta página.” é substituído.

No editor do checkout, abra **Página de pagamento Pix → Conteúdo → Abaixo do botão copiar Pix**. Edite **Texto do aviso**, ative/desative o aviso ou seu ícone e ajuste o texto do indicador de espera. Em **Estilo**, personalize as cores do aviso, do texto de espera e do círculo. Salve o rascunho e publique pelo fluxo habitual do editor. O texto aceita `**negrito**`; HTML é tratado como texto.

O preset é aplicado uma vez à loja `55c8c869-b2dd-4320-b9c7-89640f5ff8e1`, com `pix_status_version: 1` no JSON visual existente. A validação preserva a versão e as escolhas posteriores do lojista. Outras lojas mantêm sua apresentação.

Ao carregar ou restaurar o rascunho, os modelos aprovados são incorporados uma única vez. As propriedades leem diretamente esse rascunho e gravam alterações funcionais sobre o estado mais recente, para que uma edição não restaure o texto ou os selos de uma renderização anterior. O campo próprio aceita digitação, colagem, quebras de linha e limpeza completa, tem fundo/texto do editor e exibe o contador de 300 caracteres. Uma mensagem apagada ou personalizada permanece assim nas edições seguintes. Abrir a seção não publica a loja.

O indicador usa a consulta de status já existente. Não aparece sem código ou depois do prazo real do gateway, nem após pagamento/cancelamento confirmado. A animação respeita redução de movimento. A mudança não gera cobranças nem altera valores, gateways, parcelas ou vencimento do Pix.

O aviso inicial orienta a conferir favorecido e valor e consultar o banco se houver suspeita de fraude. Não afirma que alertas bancários são inofensivos.

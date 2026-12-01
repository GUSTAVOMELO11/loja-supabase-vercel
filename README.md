# loja-supabase-vercel

Base independente da loja, com React 19, TanStack Start, Tailwind, Supabase e hospedagem na Vercel. O código foi copiado de `GUSTAVOMELO11/vivellar`, commit `fee854abde133d137a2e0f92064a1972120f0115`. Este repositório tem histórico novo e não sincroniza com o Lovable.

Nenhum produto, pedido, cliente, avaliação, conta administrativa, arquivo enviado ou credencial do banco original foi importado. As funcionalidades e os componentes foram preservados para montar a nova loja.

## 1. Supabase novo

Use o projeto novo `vqmyqhkkyfunzzyanjft`, já criado em GUSTAVOMELO11, e obtenha sua URL, chave pública e chave secreta/service_role. Nunca use o projeto da loja original. Copie `.env.example` para `.env.local` e preencha somente os valores novos. A chave secreta fica somente no servidor.

Se o banco contiver somente as 22 tabelas de base e nenhuma linha, a instalação pode completar as migrações com `node --env-file=.env.local scripts/bootstrap-db.mjs --apply --adopt-empty-schema`. Essa opção recusa uma estrutura diferente ou qualquer tabela com dados. O projeto existente já tem registros iniciais de loja e acesso; preserve esses registros e revise a instalação aditiva antes de executar. Não use a opção de banco vazio nesse estado.

Para a base inicial identificada no projeto escolhido, `--adopt-base-template` permite somente a configuração inicial de mesmo ID/slug, permissões de usuários e o token interno já existentes, com todas as tabelas de negócio vazias. A instalação preserva esses registros e utiliza essa loja como raiz, sem criar outra vitrine. Recusa qualquer outra loja ou dado comercial. Não execute novamente a instalação no projeto atual, que já contém produtos.

O script de instalação usa as migrações SQL herdadas para criar tabelas, índices, funções e políticas, sem copiar linhas do banco antigo. As proteções adicionais estão em `standalone/security.sql`.

```sh
bun install --frozen-lockfile
# Carrega .env.local sem gravar a senha no histórico do terminal.
node --env-file=.env.local scripts/bootstrap-db.mjs --apply
```

A instalação recusa o backend original, URLs de projetos diferentes e qualquer banco que já contenha tabelas públicas. Em um projeto vazio ela cria a **Vivellar**, com catálogo vazio, inativa e com Pix/cartão desativados. Não agenda tarefas, envia mensagens ou cria cobranças. `standalone/identity.json` é a fonte única de ID/slug para instalação, página inicial e cache. O endereço `/` abre o catálogo já existente da Vivellar; `/loja/praxy`, `/loja/nova-loja` e `/loja/principal` redirecionam para ele preservando parâmetros de campanha. Os demais slugs continuam isolados.

## 2. Primeiro administrador

No painel do novo Supabase, crie/convide somente o proprietário em Authentication → Users. Desative cadastro público e configure TOTP/MFA. Depois de criar esse usuário, conceda a permissão manualmente no SQL Editor, substituindo o e-mail pelo seu:

```sql
insert into public.user_roles(user_id, role)
select id, 'admin'::public.app_role
from auth.users where lower(email) = lower('SEU-EMAIL-AQUI')
on conflict (user_id,role) do nothing;
```

Entre em `/auth`, cadastre o autenticador e confirme o código. O painel exige MFA; cadastrar uma conta não concede acesso administrativo automaticamente. Configure senha mínima, confirmação de e-mail e limites de tentativas no Supabase. O login Google usa diretamente Supabase Auth e depende de configurar esse provedor no projeto novo.

## 3. Vercel

Importe este repositório. O build usa o preset **vercel** do Nitro, com SSR e as funções de servidor existentes; não é um site estático. `vercel.json` define o comando de instalação/build e a região Portland (`pdx1`), próxima ao Supabase existente em Oregon (`us-west-2`). Node 24 está declarado no `package.json`.

Defina nas configurações do projeto:

| Variável | Finalidade |
| --- | --- |
| `SUPABASE_URL` | URL do Supabase novo, usada no build e no servidor |
| `SUPABASE_PUBLISHABLE_KEY` | Chave pública publishable nova |
| `SUPABASE_SECRET_KEY` | Chave secreta nova, somente servidor |
| `PUBLIC_SITE_URL` | URL HTTPS da loja nova |

A integração oficial Supabase/Vercel pode preencher as três variáveis Supabase automaticamente. Conecte o projeto existente; não é necessário criar outro banco. O código também aceita os aliases `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY`. URLs/chaves públicas explícitas do navegador e servidor devem corresponder ao mesmo projeto.

Não coloque `DATABASE_URL` nem chaves secretas no navegador. A conexão SQL é necessária apenas para instalar a estrutura e aplicar futuras migrações. O build recusa a URL antiga e uma chave de serviço em variável pública; somente a URL e a chave pública são incorporadas no JavaScript do navegador. Alterar a configuração pública exige novo build. Se a integração não fornecer a chave secreta, adicione-a diretamente em Settings → Environment Variables na Vercel, sem publicá-la no GitHub ou no chat.

No Supabase Auth, configure Site URL e os redirects do novo domínio: `/auth` e `/reset-password`. Não altere DNS/domínio da loja original. Ajustes visuais, produtos, frete, políticas e ativação da loja ficam no painel existente.

## 4. Recursos opcionais

A vitrine usa apenas o **Cabeçalho Moderno**. Comprar agora segue ao checkout com as opções escolhidas na própria página; adicionar abre o carrinho lateral. Os antigos cabeçalhos Clássico/Essencial e a janela de confirmação de compra foram removidos do código. Cards carregam somente os dados necessários à compra, sem avaliações ou conteúdo editorial.

O modelo de **Opções de pagamento** com abas Cartão/PIX é parte do código e o padrão de todas as páginas de produto, inclusive em novas instalações. O componente está em `src/components/sn/ProductPaymentOptions.tsx`, os padrões e cálculos de apresentação em `src/lib/product-payment-options.ts` e os estilos em `src/styles.css`. Exportar este repositório leva o modelo junto, sem ativação por ID de loja. As condições exibidas continuam vindo da configuração real da loja e do produto.

- **Pagamentos:** configure e teste cada gateway no painel da nova loja, com suas próprias credenciais, antes de ativar. Nenhuma credencial ou ativação anterior foi copiada. Webhooks devem apontar para o domínio novo.
- **E-mails de autenticação:** configure o SMTP do Supabase e o domínio remetente.
- **Verificação de rastreamento:** configure `RESEND_API_KEY` e `EMAIL_FROM` com um remetente verificado. O código de identidade continua obrigatório; sem e-mail configurado, a consulta protegida permanece indisponível.
- **Assistente de dúvidas:** opcional, exige `AI_API_KEY` e `AI_MODEL`; `AI_BASE_URL` permite um endpoint compatível com OpenAI Responses. Sem chave/modelo ele não faz chamadas de IA.
- **WhatsApp, UTMify, pixels, recuperação Pix e fornecedores:** cadastre novos dados no painel. Não há automações agendadas na Vercel por padrão. Ative somente após configurar a loja e os endpoints correspondentes.

## Verificação local

```sh
node node_modules/typescript/bin/tsc --noEmit
npm test
node --env-file=.env.local node_modules/vite/bin/vite.js
node --env-file=.env.local node_modules/vite/bin/vite.js build
```

O build de CI usa chaves fictícias e não conecta a nenhum banco real. Build e testes não comprovam credenciais, SMTP, gateways ou entrega de webhooks em uma conta ainda não configurada. Essas integrações precisam de validação própria depois da conexão.

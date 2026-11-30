# loja-supabase-vercel

Base independente da loja, com React 19, TanStack Start, Tailwind, Supabase e hospedagem na Vercel. O código foi copiado de `GUSTAVOMELO11/vivellar`, commit `fee854abde133d137a2e0f92064a1972120f0115`. Este repositório tem histórico novo e não sincroniza com o Lovable.

Nenhum produto, pedido, cliente, avaliação, conta administrativa, arquivo enviado ou credencial do banco original foi importado. As funcionalidades e os componentes foram preservados para montar a nova loja.

## 1. Supabase novo

Crie um projeto vazio e anote a URL, a chave pública e a chave secreta/service_role. Nunca use o projeto da loja original. Copie `.env.example` para `.env.local` e preencha somente os valores novos. As duas URLs e as duas chaves públicas devem corresponder ao mesmo projeto. A chave de serviço fica somente no servidor.

Para o banco novo já existente, que contém somente as 22 tabelas de base e nenhuma linha, a instalação pode completar as migrações com `node --env-file=.env.local scripts/bootstrap-db.mjs --apply --adopt-empty-schema`. Essa opção recusa uma estrutura diferente ou qualquer tabela com dados.

O script de instalação usa as migrações SQL herdadas para criar tabelas, índices, funções e políticas, sem copiar linhas do banco antigo. As proteções adicionais estão em `standalone/security.sql`.

```sh
bun install --frozen-lockfile
# Carrega .env.local sem gravar a senha no histórico do terminal.
node --env-file=.env.local scripts/bootstrap-db.mjs --apply
```

A instalação recusa o backend original, URLs de projetos diferentes e qualquer banco que já contenha tabelas públicas. Ela cria uma loja chamada **Nova Loja**, com ID próprio, catálogo vazio, inativa e com Pix/cartão desativados. Não agenda tarefas, envia mensagens ou cria cobranças. O ID e o slug estão em `standalone/identity.json`.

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
| `VITE_SUPABASE_URL` | URL pública do Supabase novo, usada no build do navegador |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Chave pública anon/publishable nova |
| `SUPABASE_URL` | A mesma URL, usada pelas funções de servidor |
| `SUPABASE_PUBLISHABLE_KEY` | A mesma chave pública, usada no servidor |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave secreta/service_role nova, somente servidor |
| `PUBLIC_SITE_URL` | URL HTTPS da loja nova |

Não coloque `DATABASE_URL` no navegador. Ela é necessária apenas para instalar a estrutura e aplicar futuras migrações. O build recusa a URL antiga e uma chave de serviço em variável pública. Alterar `VITE_*` exige novo build.

No Supabase Auth, configure Site URL e os redirects do novo domínio: `/auth` e `/reset-password`. Não altere DNS/domínio da loja original. Ajustes visuais, produtos, frete, políticas e ativação da loja ficam no painel existente.

## 4. Recursos opcionais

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

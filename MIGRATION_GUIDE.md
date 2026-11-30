# Projeto independente — guia de configuração

Esta cópia remove os vínculos conhecidos com a conta original. O projeto
continua sendo React + Tailwind + TanStack Start, com código de checkout,
painel, rotas, banco e integrações preservado.

**IMPORTANTE:** O código está isolado da conta anterior, mas não é um
site pronto para produção: não há banco, credenciais, registros de lojas,
produtos, gateways ou autenticação configurados. Não aponte este projeto
para o Supabase de produção original. Não execute disparos reais de cobrança
ou WhatsApp até concluir a configuração e os testes.

## 1. Criar repositório sem histórico

Extraia o ZIP em uma pasta nova e execute:

```sh
git init
git checkout -b main
git add .
git commit -m "Projeto independente inicial"
```

Crie um repositório GitHub novo e conecte-o apenas ao novo projeto/conta.
Não reutilize remote nem tokens do repositório antigo.

## 2. Configurar ambiente e banco novos

Copie `.env.example` para `.env.local` (nunca envie `.env.local` para GitHub).
Cadastre as mesmas variáveis no novo ambiente de deploy:

* `SUPABASE_URL` e `VITE_SUPABASE_URL`: URL de um NOVO projeto Supabase.
* `SUPABASE_PUBLISHABLE_KEY` e `VITE_SUPABASE_PUBLISHABLE_KEY`: chave pública do novo banco.
* `SUPABASE_SERVICE_ROLE_KEY`: nova chave privada, **somente servidor**.
* `LOVABLE_DB_MIGRATION_URL`: URL de conexão ao NOVO banco para migrações.
* `LOVABLE_CRON_SECRET`: segredos NOVOS para tarefas agendadas.
* `PUBLIC_SITE_URL`: domínio da nova loja (sem apontar para a antiga).
* `MAGNUS_API_ENDPOINT` e `VENUSPAY_API_BASE`: configure somente após
  validar endpoints autorizados/contratos. Foram removidos endereços
  previamente fixos de backends de terceiros; não usar as credenciais antigas.
* `LOVABLE_API_KEY`: a IA de perguntas sobre produtos depende do gateway da
  plataforma. Gere nova autorização na nova conta ou migre para outro serviço.

A pasta `supabase/migrations` mantém **estrutura do banco**, mas o seed de
loja/produtos/avaliações da migração inicial foi removido deliberadamente.
Faça migrações somente no banco novo, após revisar a ordem de migrações
Supabase/Drizzle e as permissões RLS. A função de primeira inscrição como
administrador permanece no esquema inicial: proteja o ambiente de cadastro.

## 3. Imagens

O ZIP original não continha os arquivos binários das imagens cadastradas
como metadados `*.asset.json` da plataforma antiga. Esses metadados foram
retirados. O logo padrão usa o arquivo já presente `public/header-logo.png`.
Os selos antigos que não estavam em formato de imagem foram substituídos por
três SVGs genéricos locais; revise os selos antes da publicação. Outras fotos
de produtos e vídeos deverão ser enviados novamente para o armazenamento
novo pelo painel, sem aproveitar o storage antigo.

## 4. Dependências específicas da plataforma

O código ainda importa pacotes como `@lovable.dev/vite-tanstack-config`,
`@lovable.dev/cloud-auth-js` e funções do gateway de IA/cron. Eles NÃO são
credenciais ou vínculos a uma conta específica; mantê-los preserva a lógica
para uma NOVA conta Lovable, mas significa que ainda existe dependência da
plataforma. Se desejar ficar totalmente independente do Lovable, será
necessário migrar a autenticação, configuração Vite, cron e IA — outro
trabalho técnico, que NÃO foi feito nesta limpeza para evitar quebrar o site.

## 5. Antes de publicar

1. Instale dependências em ambiente novo (`bun install` ou instalação equivalente).
2. Execute testes/build em ambiente isolado, sem acesso à produção antiga.
3. Crie um banco novo, aplique migrações revisadas, configure contas admin.
4. Cadastre novas lojas, produtos, mídias, domínios e políticas.
5. Configure credenciais NOVAS para Pix/cartão, PlugSend, Meta e demais serviços.
6. Valide URLs de webhooks e CORS; não use URLs ou chaves da conta antiga.
7. Teste pagamentos em ambiente sandbox, recuperação de Pix e idempotência.
8. Somente depois faça deploy em novo domínio e confirme isolamento dos dados.

## Observações de segurança

Remover chaves do ZIP não revoga chaves já expostas. Se o `.env` original
foi publicado ou compartilhado, considere revogação/rotação no painel de
cada serviço. Configure novos secrets sem colocá-los no Git. Remova quaisquer
vínculos manualmente existentes em Vercel, GitHub, Lovable, Supabase e gateways.

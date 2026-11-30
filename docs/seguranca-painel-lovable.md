# Segurança do painel — Lovable Cloud

## Implementado no código

- Login e recuperação com fundo preto, botões vermelhos e sem cadastro público na interface.
- Apenas usuários com a permissão `admin` passam para o cadastro/verificação do autenticador.
- Primeiro acesso autorizado: cadastrar um aplicativo autenticador, escanear o QR e confirmar um código. A chave/QR ficam apenas na memória da tela e nunca são registrados em logs.
- Acesso seguinte, por senha ou Google: confirmar o autenticador antes de abrir o painel.
- `requireAdminAuth` compõe o middleware gerado que verifica o JWT e exige `aal2` antes de qualquer função administrativa. As verificações de administrador e de loja continuam nos handlers. Respostas privadas usam `Cache-Control: private, no-store`.
- Recuperar a senha não ignora fatores existentes. A nova senha tem confirmação e pelo menos 12 caracteres na interface; após a troca, o fluxo solicita encerramento global das sessões e um novo login.
- A implementação usa o serviço de autenticação já integrado ao Lovable Cloud. Não depende de Cloudflare, CAPTCHA ou novas chaves externas, conforme a escolha do proprietário.
- CI executa dependências congeladas, TypeScript, todos os testes e build em pull requests e atualizações de `main`, sem segredos de produção e com permissões apenas de leitura.

## Configuração gerenciada a conferir no Lovable

A configuração do Lovable Cloud e as políticas do banco não foram alteradas por este trabalho. Os testes não criaram uma conta real, cadastraram um fator no usuário do proprietário ou alteraram suas credenciais.

1. Confirmar que o serviço de autenticação permite cadastrar/verificar TOTP. O proprietário configura seu próprio aplicativo no próximo login. Se o provedor recusar o cadastro, corrigir a configuração; não liberar o painel sem MFA como alternativa.
2. Fechar cadastros públicos no provedor, inclusive criação automática indesejada pelo Google. Administradores novos precisam de convite/autorização explícita. Remover o botão não desativa a API de cadastro.
3. Aplicar MFA também nas políticas RLS das tabelas privadas, RPCs privilegiadas e armazenamento privado. As políticas existentes verificam `admin`, o que não equivale a exigir `aal2`. O middleware protege as funções deste aplicativo; chamadas diretas à API do backend precisam da proteção no banco. Preservar a consulta da própria permissão e o cadastro/verificação do fator em `aal1`; preservar a loja/checkout públicos.
4. Conferir limites de tentativas, senha mínima no provedor, confirmação de convites/e-mail, URLs de redirecionamento restritas aos domínios reais e configurações disponíveis de expiração/revogação de sessões. As regras do formulário não substituem as do provedor.
5. Validar os logs de autenticação do Cloud e o procedimento de recuperação do autenticador pelo responsável do projeto. Revogar refresh tokens não invalida instantaneamente todo JWT já emitido; respeitar os limites e a expiração do provedor.

## Prompt pronto para concluir no Lovable

> Conclua a configuração de segurança do backend deste projeto sem recriar o login/2FA sincronizado pelo GitHub. Preserve o layout e o MFA obrigatório nas funções administrativas. Verifique TOTP, feche cadastro público e criação automática de administradores (inclusive via OAuth), mantendo convites e autorização manual. Aplique exigência de JWT `aal2` por políticas RLS restritivas nas operações administrativas, RPCs privilegiadas e armazenamento privado. Preserve a consulta da própria permissão `has_role` e os fluxos de cadastrar/confirmar o autenticador, que precisam funcionar antes de `aal2`. Preserve acesso público à loja, checkout, pagamentos e clientes. O proprietário escolheu autenticação em dois fatores sem CAPTCHA/Cloudflare ou chaves externas. Ajuste regras de senha, tentativas e sessões no provedor e confira os logs. Não invente credenciais, não conceda `admin` automaticamente e não remova as verificações de loja. Teste os casos sem sessão, `aal1`, usuário comum, administrador `aal2` e recuperação com fator existente. Informe precisamente o que foi configurado e o que ainda depender de ação do proprietário.

## Publicação e recuperação

Publicar a versão no Lovable e testar com o proprietário. Guardar o backup do aplicativo autenticador em local seguro e manter uma forma de recuperação administrada pelo responsável do projeto. Não remover fatores verificados automaticamente nem liberar o painel em `aal1` para contornar dificuldade de acesso.

O workflow fornece resultados de CI. Torná-los obrigatórios antes de merge é uma configuração adicional de proteção da branch no GitHub. Este trabalho não altera regras de branch ou faturamento.

## Referências

- [Lovable Cloud](https://docs.lovable.dev/features/cloud)
- [MFA e aplicação das regras no servidor/banco](https://supabase.com/docs/guides/auth/auth-mfa)
- [Autenticador TOTP](https://supabase.com/docs/guides/auth/auth-mfa/totp)

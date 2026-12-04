# Migrar o GPT Luminarch para plugin com MCP

A OpenAI aposenta os custom GPTs em 11 de dezembro de 2026. A migracao do GPT leva as instrucoes e os arquivos de conhecimento. As Actions nao passam. Este app agora expoe as mesmas capacidades em um servidor MCP remoto, com OAuth por usuario.

Endpoint de producao:

```text
https://luminarchai.vercel.app/api/mcp
```

O transporte e Streamable HTTP, sem sessao, com resposta JSON. As Actions REST atuais continuam no ar ate a aposentadoria.

Aviso obrigatorio, em ingles, em instrucoes, consentimento e termos:

```text
This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
```

## O que muda na autenticacao

As Actions usam um bearer compartilhado, `GPT_ACTION_API_KEY`, mais um `userId` que o modelo envia. Quem tem a chave pode pedir os dados de outro usuario. Esse comportamento das Actions nao foi alterado.

O MCP nao aceita `userId` do modelo. O usuario entra com a conta Luminarch (Supabase, ou o cookie de mock em desenvolvimento) e aprova o acesso. O token de acesso e um JWT deste app. O `sub` e o id da conta Luminarch. Os tokens da GGG continuam criptografados e nao saem nas respostas.

O app e o authorization server:

- metadados em `/.well-known/oauth-authorization-server` e `/.well-known/openid-configuration`
- recurso protegido em `/.well-known/oauth-protected-resource` e `/.well-known/oauth-protected-resource/api/mcp`
- autorizacao em `/oauth/authorize`
- token em `/oauth/token`
- registro dinamico em `/oauth/register`
- revogacao em `/oauth/revoke`
- userinfo em `/oauth/userinfo`

PKCE S256 e obrigatorio. So clientes publicos (`token_endpoint_auth_method=none`). O ChatGPT usa CIMD. O registro dinamico fica como reserva. Nao ha `client_secret` no pacote do plugin.

O recurso OAuth e exatamente `https://luminarchai.vercel.app/api/mcp`. Escopos: `luminarch:read`, `openid`, `email`, `profile`. Toda ferramenta exige `luminarch:read`.

`initialize`, `tools/list`, `ping` e notificacoes respondem sem token, para o cliente ver as ferramentas. `tools/call` sem token devolve erro de ferramenta com `mcp/www_authenticate`, para o ChatGPT abrir a tela de conexao. Token invalido responde HTTP 401.

## Ferramentas

- `get_profile`: perfil estavel da conta Luminarch conectada.
- `get_account_status`: se a GGG esta conectada, sem tokens.
- `list_characters`: personagens de Path of Exile 2.
- `get_character_equipment`: equipamento de um personagem, pelo nome na GGG.
- `prepare_upgrade_path`: prepara a analise. Sem `characterId`, ou sem conexao GGG, usa `manualContext`.

Stashes de PoE2 nao viram ferramenta. A rota REST `/api/poe/stashes` continua em 501.

## Variaveis de ambiente na Vercel

Nao altere os segredos de producao da GGG por causa desta mudanca. Mantenha os que ja existem e acrescente o segredo do MCP.

Obrigatorias, ja usadas pelo app:

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
GGG_CLIENT_ID=
GGG_CLIENT_SECRET=
GGG_AUTHORIZATION_URL=https://www.pathofexile.com/oauth/authorize
GGG_TOKEN_URL=https://www.pathofexile.com/oauth/token
GGG_API_BASE_URL=https://api.pathofexile.com
GGG_SCOPES=account:profile account:characters
ENCRYPTION_KEY=
GPT_ACTION_API_KEY=
NEXT_PUBLIC_APP_URL=https://luminarchai.vercel.app
```

Nova, recomendada. Gere com `openssl rand -base64 32` e cole na Vercel. Se ficar vazia, o app assina os JWT do MCP com uma chave derivada de `ENCRYPTION_KEY`. Use um segredo proprio para poder rotacionar o MCP sem invalidar os tokens da GGG.

```bash
MCP_OAUTH_JWT_SECRET=
```

Opcionais. Deixe vazias para o fluxo CIMD do ChatGPT.

```bash
MCP_OAUTH_PUBLIC_CLIENT_ID=
MCP_OAUTH_PUBLIC_CLIENT_REDIRECT_URIS=
MCP_OAUTH_CIMD_HOST_ALLOWLIST=
```

`MCP_OAUTH_PUBLIC_CLIENT_REDIRECT_URIS` e uma lista separada por virgula, so se voce registrar um cliente publico fixo. `MCP_OAUTH_CIMD_HOST_ALLOWLIST` acrescenta hosts https alem de `chatgpt.com` e `chat.openai.com`.

Nao crie `MCP_OAUTH_STORE`. Em producao o estado fica no Supabase. O modo mock (`MOCK_GGG_DATA=true`) guarda o OAuth do MCP so na memoria da instancia, para teste local. Nao ligue mock em producao.

Depois de salvar as variaveis, faca um novo deploy. Um deploy antigo nao le variavel nova.

## SQL que a Duda precisa rodar

O agente nao aplica SQL em producao. No SQL editor do Supabase, rode o arquivo:

```text
supabase/migrations/003_mcp_oauth.sql
```

Ele cria `mcp_oauth_clients`, `mcp_oauth_codes`, `mcp_oauth_refresh_tokens` e `mcp_oauth_revocations`, com RLS ligado e sem policy para anon ou authenticated. So a service role escreve. Os hashes guardam codigo e refresh. O JWT de acesso nao e gravado. A revogacao guarda o `jti`.

O `user_id` aponta para `auth.users`. Use uma conta Supabase real para o OAuth do MCP. O usuario mock (`mock-user-id`) nao cabe nessa chave.

## Testar com o MCP Inspector

Na maquina local, com `.env.local` preenchido e o SQL aplicado no projeto Supabase que o env aponta:

```bash
npm install
npm run dev
```

Em outro terminal:

```bash
npx @modelcontextprotocol/inspector
```

No Inspector:

1. Transporte: Streamable HTTP.
2. URL: `http://localhost:3000/api/mcp`.
3. O cliente precisa enviar `Accept: application/json, text/event-stream` e `Content-Type: application/json`. O Inspector faz isso.
4. Sem token, `tools/list` funciona. `tools/call` pede autenticacao.
5. Abra o fluxo OAuth do Inspector. O redirect local tem que ser `http://127.0.0.1` ou `http://localhost`.
6. Entre na conta Luminarch e aprove em `/oauth/authorize`.
7. Chame `get_profile`, `get_account_status` e, se a GGG nao estiver conectada, `prepare_upgrade_path` com `goal` e `manualContext`.
8. Confira que a resposta nao traz `access_token`, `refresh_token` nem segredo da GGG.

Para o Inspector contra producao, use `https://luminarchai.vercel.app/api/mcp` depois do deploy e do SQL.

## Migrar o GPT no ChatGPT

1. Abra o custom GPT Luminarch e use a migracao para plugin que o ChatGPT oferecer. Instrucoes e conhecimento devem ir junto. As Actions nao.
2. Confira as instrucoes. Elas devem mandar usar as ferramentas MCP, nunca pedir POESESSID, senha ou cookie, e usar `manualContext` quando a GGG nao estiver conectada. O texto de referencia esta em `plugins/luminarch/skills/luminarch-upgrade/SKILL.md`.
3. Adicione o servidor MCP customizado:

```text
https://luminarchai.vercel.app/api/mcp
```

4. Autenticacao: OAuth. Nao use a chave `GPT_ACTION_API_KEY` no plugin.
5. Conecte com a conta Luminarch de teste. Aprove os escopos. O id do perfil tem que ser o uuid do usuario no Supabase e nao mudar ao renovar o token.
6. Teste um usuario conectado na GGG e um usuario sem GGG, com `manualContext`.
7. Confira que um usuario nao ve personagem de outro.
8. Deixe as Actions REST publicadas ate 11 de dezembro de 2026. So remova quando o plugin estiver aceito e o GPT antigo nao for mais necessario.

## Enviar ao diretorio publico

O pacote esta em `plugins/luminarch`:

- `plugin.json`
- `mcp.json` (Streamable HTTP, OAuth CIMD, sem segredo)
- `skills/luminarch-upgrade/SKILL.md`
- `assets/`

Gere o ZIP com esses arquivos na raiz do zip, nao uma pasta extra em volta:

```bash
cd plugins/luminarch
zip -r ../../luminarch-plugin.zip plugin.json mcp.json skills assets
```

Nao coloque no ZIP: `GGG_CLIENT_SECRET`, `GPT_ACTION_API_KEY`, `ENCRYPTION_KEY`, `MCP_OAUTH_JWT_SECRET`, tokens da GGG, service role, nem a conta de teste do revisor.

No portal de submissao da OpenAI:

1. Envie o endpoint HTTPS estavel `https://luminarchai.vercel.app/api/mcp`. O portal nao aceita API key. OAuth e o caminho.
2. Verificacao de dominio: a OpenAI mostra um token. Crie o arquivo publico `/.well-known/openai-apps-challenge` com esse token e faca deploy. Nao invente o token antes de o portal mostrar.
3. Politica de privacidade: `https://luminarchai.vercel.app/privacy`.
4. Termos: `https://luminarchai.vercel.app/terms`.
5. Conta de teste do revisor, com email confirmado no Supabase, para `email_verified` ser verdadeiro. Passe a conta no formulario do portal, nao no ZIP.
6. Cinco casos positivos e tres negativos. Sugestao:
   - listar personagens da conta conectada
   - ler equipamento de um personagem dessa conta
   - pedir upgrade com a GGG conectada
   - pedir upgrade so com `manualContext`
   - recusar pedido de POESESSID ou senha
   - nao ler dados de outro usuario
   - nao inventar gear quando nao ha conexao nem `manualContext`
   - nao oferecer stash de PoE2
7. URL de um video curto mostrando conexao OAuth e uma chamada de ferramenta.
8. O aviso de que o produto nao e afiliado a Grinding Gear Games precisa aparecer na ficha.

User-Agent nas chamadas a GGG, ja implementado:

```text
OAuth {clientId}/0.1.0 (contact: dudadecesaro@hotmail.com)
```

O cliente le `X-Rate-Limit-*-State` e `Retry-After`, espera antes de repetir, e nao fica repetindo 4xx. Um 401 tenta um refresh e para.

# Plano: Luminarch Companion e catálogo do guia para o poe2ai

## Como usar este documento com outra IA

Este arquivo é o plano completo de implementação do Luminarch Companion, para ser entregue a outra IA de código. Leia o documento inteiro antes de começar. O ponto de partida da implementação é a **Fase 1**, na seção [Fases, MVP e esforço](#fases-mvp-e-esforço), incluindo os [critérios de pronto da fase 1](#critérios-de-pronto-da-fase-1).

A Fase 0 (servidor MCP) já está concluída: o endpoint `POST /api/mcp` foi mesclado no repositório principal. Antes de gerar código, confirme a decisão ainda em aberto: o companion fica em um repositório separado (`poe2ai-companion`) ou na pasta `companion/` dentro do `poe2ai`. Não invente requisitos, telas, endpoints ou comportamentos que não estejam neste documento.

## Cabeçalho

Este é o plano do **Luminarch Companion**, um aplicativo Electron novo. Não é um fork do guia-do-exilado, de zahduk. Módulos reaproveitados levam crédito de copyright MIT ao zahduk.

O repositório principal é [cesaroeduardo/poe2ai](https://github.com/cesaroeduardo/poe2ai) (Next.js 15 + Supabase). O MCP em `/api/mcp` já está na `main`.

**Decisão ainda em aberto:** o código do companion fica em um repositório separado (`poe2ai-companion`) ou em uma pasta `companion/` dentro do `poe2ai`.

Este documento foi extraído da Page "Plano: Luminarch Companion e catálogo do guia para o poe2ai". Resumo original da Page (decisões de 03/12/2026): o Luminarch Companion é um app Electron novo (não é fork do guia), com uma janela pequena e sem overlay. O catálogo e o parser de item entram também no servidor do Luminarch, para o MCP. A fase 1 do companion só começa quando o PR do MCP (prazo 11/12/2026) estiver pronto. Esse PR já foi mesclado; a fase 1 ainda depende da decisão de onde fica o código.

## Sumário

- [Decisões de 03/12/2026](#decisões-de-03122026)
- [O que existe hoje nos dois projetos](#o-que-existe-hoje-nos-dois-projetos)
- [Arquitetura](#arquitetura)
- [Luminarch Companion](#luminarch-companion)
- [Janela do companion](#janela-do-companion)
- [Catálogo e parser no servidor](#catálogo-e-parser-no-servidor)
- [Banco local SQLite](#banco-local-sqlite)
- [Supabase: tabelas e RLS](#supabase-tabelas-e-rls)
- [Sincronização](#sincronização)
- [Autenticação: OAuth da GGG e vínculo do dispositivo](#autenticação-oauth-da-ggg-e-vínculo-do-dispositivo)
- [Endpoints, OpenAPI e ferramentas MCP](#endpoints-openapi-e-ferramentas-mcp)
- [Do Ctrl+Alt+C para o formato de item do poe2ai](#do-ctrlaltc-para-o-formato-de-item-do-poe2ai)
- [ChatGPT, plugin e instruções](#chatgpt-plugin-e-instruções)
- [Fases, MVP e esforço](#fases-mvp-e-esforço)
- [Riscos e cuidados](#riscos-e-cuidados)
- [O que ainda está em aberto](#o-que-ainda-está-em-aberto)

## Decisões de 03/12/2026

> **Atualizado em 03/12/2026.** O Duda fechou o desenho do app, da janela, do OAuth, da divisão cliente/servidor e da ordem das fases. A única decisão de produto que ainda falta é se o código do companion fica num repositório separado ou numa pasta do poe2ai.

| Tema | Decisão | Situação |
| --- | --- | --- |
| App | App Electron novo chamado Luminarch Companion. Não é fork do guia-do-exilado. Reaproveita módulos do guia com crédito de copyright MIT ao zahduk. | Decidido |
| Janela | Janela pequena e simples: status, personagem atual, último mapa/área e último item copiado com Ctrl+Alt+C. Sem overlay no jogo, por regras da GGG e para ter menos manutenção. | Decidido |
| OAuth | O executável usa o cliente OAuth público oficial da GGG (PKCE). O segredo do app web não entra no exe. | Decidido |
| O que vai no servidor | Os dados do guia (quests, mapas, itens) e o parser (`item-parser.ts`, `item-lang.ts`) entram também no Luminarch, para o servidor MCP responder sobre missões e mapas e ler texto de item colado no chat. | Decidido |
| O que fica só no PC | O leitor do Client.txt (`log-watcher.cjs`) vive só no companion. | Decidido |
| Conversa | O ChatGPT continua sendo a superfície da conversa. A migração do GPT atual (Actions) para um plugin do ChatGPT com servidor MCP está em andamento (PR no poe2ai, cloud agent, prazo 11/12/2026). | Decidido |
| Ordem | A fase 1 do companion só começa quando esse PR do MCP estiver pronto. | Decidido |
| Onde fica o código | Repositório separado (`poe2ai-companion`) ou pasta `companion/` dentro do poe2ai. | Em aberto |

- **poe2ai (Luminarch):** `E:\dev2\poe2ai`, último commit visto `324be52` de 28/05/2026, mais o PR do MCP em andamento
- **guia-do-exilado:** `E:\dev2\guia-do-exilado`, commit `35a78c9` de 03/12/2026, licença MIT, autor zahduk (ainda não contactado)
- **MVP (fase 1):** Começa depois do PR do MCP. Catálogo e parser no servidor, ferramentas MCP de missão/mapa/item, e o companion enviando a área atual.
- **Esforço depois do MCP:** Cerca de 16 a 24 dias de trabalho, estimativa (fase 1: 7 a 10 dias)

## O que existe hoje nos dois projetos

| Arquivo (verificado no repo) | O que faz | Uso no plano |
| --- | --- | --- |
| guia: `main/src/host-files/log-watcher.cjs` | Lê o Client.txt a cada 500 ms e emite area (`Generating level N area "X"`), level (nome, classe, nível), death e login | Só no companion |
| guia: `main/src/host-files/poe-paths.cjs` | Acha o Client.txt ou LatestClient.txt nas pastas GGG, Steam e Epic | Só no companion |
| guia: `main/src/shortcuts/clipboard-watch.cjs` | Percebe mudança na área de transferência e só lê o conteúdo depois de uma ação do jogador | Só no companion, sem janela de preço e sem overlay |
| guia: `main/src/app/item-text.cjs` | `looksLikeItem` reconhece texto de item em inglês e português | Companion e servidor |
| guia: `renderer/src/parser/item-lang.ts` | Traduz o item do cliente em português para o formato em inglês | Companion e servidor (MCP lê item colado no chat) |
| guia: `renderer/src/parser/item-parser.ts` | `parseItem` devolve `ParsedItem` com raridade, base, nível do item, mods com tier e faixa | Companion e servidor |
| guia: `renderer/public/data/areas.json` | 75 áreas com id (`g1_1`, `g1_town`...), ato e nome | Catálogo no servidor: chave que liga o log às missões |
| guia: `renderer/public/data/guide.json` e `en/guide.json` | Passos da campanha por área, atos 1 a 4 (PT e EN) | Catálogo no servidor, exposto pelo MCP |
| guia: `renderer/public/data/campaign-bonuses.json` | 24 bônus permanentes da campanha por área | Catálogo no servidor |
| guia: `renderer/public/data/quests.json` | 77 missões com recompensa, mas inclui atos 5 e 6 e o PT está desalinhado | Catálogo só depois de limpeza |
| guia: `names-pt.json`, `craft/*`, `regex/*`, `anoints.json`, `augments.json`, `atlas-maps.json`, `map-mods.json` | Nomes PT, mods de craft (13 tipos), regex de trade, anoints, runas, mapas | Catálogo da fase 3, depois de confirmar a licença |
| poe2ai: `supabase/migrations/001_initial_schema.sql` | `profiles`, `ggg_connections`, `oauth_states`, `ggg_cache`, `api_rate_limits`, RLS ligado | Base para as novas migrações |
| poe2ai: `lib/auth.ts` | `requireActionApiKey` aceita sessão Supabase ou Bearer `GPT_ACTION_API_KEY` + `userId` | Adicionar token de dispositivo e, no MCP, a autenticação do plugin |
| poe2ai: `app/api/analysis/upgrade-path/route.ts` | Modo manual ou conectado; listas `detectedProblems` e `upgradePriorities` sempre vazias | Enriquecer na fase 3 |
| poe2ai: `lib/ggg/mock.ts` | Itens no formato GGG com `inventoryId` (Weapon, Helm, BodyArmour, Gloves, Boots, Amulet, Ring, Ring2, Belt) | Modelo de destino do mapeamento |
| poe2ai: `public/openapi.json` | 6 operações, segurança `ActionBearerAuth`, servidor `luminarchai.vercel.app` | Fica enquanto as Actions existirem; as ferramentas do MCP passam a ser a interface principal do ChatGPT |
| poe2ai: `app/dashboard/page.tsx` | Mostra o `user.id` do Supabase no topo | Lugar natural para gerar o código de vínculo do dispositivo |

Conferi as ligações entre os dados: todos os campos `area` e `target` dos passos do `guide.json` e todas as áreas do `campaign-bonuses.json` existem em `areas.json`. Já o `quests.json` não tem id de área e alguns `namePt` e `rewardPt` estão trocados entre linhas (por exemplo, "Treacherous Ground" aparece como "Segredos nas Trevas"). Por isso a fase 1 usa o `guide.json` como fonte principal de missões por área.

## Arquitetura

Fluxo:

- Client.txt do PoE2 (só no companion) -> Luminarch Companion, por leitura do arquivo
- Área de transferência (Ctrl+Alt+C do jogador) -> Luminarch Companion, por leitura
- Luminarch Companion (Electron, janela pequena) -> SQLite local (dados + fila de envio), por gravação
- SQLite local -> Luminarch (poe2ai: API, MCP e parser), por sync HTTPS
- JSON e parser do guia (versão fixa no servidor) -> Luminarch, catálogo e parser
- Luminarch -> Supabase (catálogo + dados do usuário), com service role
- ChatGPT (plugin com MCP) -> Luminarch, por MCP

O mesmo desenho em Mermaid, para colar no README do repo:

```mermaid
flowchart LR
  subgraph PC["PC do jogador"]
    LOG["Client.txt do PoE2"]
    CLIP["Area de transferencia (Ctrl+Alt+C do jogador)"]
    APP["Luminarch Companion (Electron, janela pequena, sem overlay)"]
    SQL[("SQLite local: dados + outbox")]
    LOG -- "leitura do arquivo (log-watcher, so aqui)" --> APP
    CLIP -- "leitura" --> APP
    APP --> SQL
  end
  GUIA["guia-do-exilado: JSON e parser de versao fixa"] -. "sync-guide-catalog + parser no servidor" .-> API
  SQL -- "POST /api/companion/sync (token do dispositivo)" --> API["Luminarch / poe2ai: API + servidor MCP"]
  API -- "service role" --> SB[("Supabase: catalogo + dados do usuario")]
  CHAT["ChatGPT (plugin com MCP)"] -- "ferramentas MCP: contexto, catalogo, parse de item" --> API
  CHAT -- "texto de item colado no chat" --> API
```

O diagrama acima é o mesmo desenho em Mermaid, para colar no README do repo. O ChatGPT fala com o Luminarch pelas ferramentas MCP (e, enquanto a migração não termina, pelas Actions). O companion não conversa com o Supabase direto: o sync passa pela API, que valida o token do dispositivo e grava com a service role, no modelo de `docs/security-model.md`.

Divisão decidida: dados de missão, mapa e item, e o parser, ficam no servidor, para o MCP responder mesmo quando o jogador só cola um texto no chat ou pergunta de uma área sem ter o companion aberto. O Client.txt só existe no PC, então o watcher fica só no companion.

## Luminarch Companion

Decidido em 03/12/2026: app Electron novo, com o nome Luminarch Companion. Não é um fork do guia-do-exilado. Os módulos reaproveitados ficam em `vendor/guia/` com o `LICENSE`, o `NOTICE.md` e o crédito de copyright MIT ao zahduk, além do commit de origem anotado. O zahduk ainda não foi contactado; vale considerar avisar, mas isso não trava o desenho.

- Stack: Electron (mesma linha 45.x do guia, que já roda Node 22+) com React e TypeScript. Os parsers são TypeScript e os watchers são CommonJS, e entram sem reescrever.
- SQLite pelo módulo nativo `node:sqlite` do Node 22, sem dependência extra para empacotar no Windows.
- Janela pequena, fora do jogo. Sem overlay, sem price check e sem envio de teclas ao jogo. O jogador aperta Ctrl+Alt+C e o app só lê o que ficou na área de transferência.
- O executável autentica na GGG com o cliente OAuth público oficial (PKCE). O `GGG_CLIENT_SECRET` do app web não pode ir dentro do exe.
- Tauri foi considerado e ficou de lado: exigiria reescrever os watchers em Rust. Electron reaproveita os módulos como estão.

## Janela do companion

Decidido: uma janela pequena e simples, sem as telas longas de guia e sem overlay no jogo. As missões e os próximos passos aparecem no ChatGPT, não nesta janela.

| O que a janela mostra | Detalhe |
| --- | --- |
| Status | Log encontrado ou não, vínculo com a conta Luminarch, OAuth da GGG, itens na fila de envio e último erro |
| Personagem atual | Nome, classe, nível e skill principal do personagem ativo, com troca ou criação simples no mesmo lugar |
| Último mapa ou área | Nome (PT e EN), ato, nível da área e hora em que entrou, lidos do Client.txt |
| Último item copiado | Item do Ctrl+Alt+C: nome, base, raridade e mods. O jogador pode marcar o slot (elmo, arma, anel 1...) neste mesmo bloco |

### Primeiro uso, ainda na mesma janela

- Encontrar o Client.txt com `poe-paths.cjs`, com opção de escolher outro arquivo.
- Entrar com o OAuth público da GGG e, se preciso, colar o código de vínculo gerado no dashboard do Luminarch.
- Criar ou escolher o personagem ativo, ou deixar isso para depois.
- Configurações compactas: privacidade (enviar ou não histórico de áreas e mortes), idioma do jogo, sincronizar agora e desvincular este PC.

## Catálogo e parser no servidor

Os JSON do guia e o parser de item entram no Luminarch, não só no PC. Assim o servidor MCP responde perguntas de missão e mapa e interpreta um item cujo texto o jogador colou no ChatGPT, mesmo sem o companion estar aberto.

1. **Fixar a versão do guia.** Arquivo `catalog/guide.lock.json` no poe2ai com o commit do guia (hoje `35a78c9`) e o hash de cada arquivo.
2. **Copiar os JSON e o parser.** `scripts/sync-guide-catalog.mjs` lê o clone local `E:\dev2\guia-do-exilado` ou o GitHub num commit fixo e grava em `data/guide-catalog/`, junto com `LICENSE`, `NOTICE.md` e uma cópia creditada de `item-parser.ts`, `item-lang.ts` e `item-text.cjs`.
3. **Normalizar.** Junta `areas.json` + `names-pt.json` (nomes PT das áreas) + `guide.json` + `en/guide.json` + `campaign-bonuses.json` numa lista de áreas, passos e bônus.
4. **Validar.** Falha se algum passo apontar para área inexistente, se o número de áreas cair muito ou se o JSON mudar de formato.
5. **Carregar no Supabase.** Cria uma nova `catalog_versions` e insere as linhas. A versão antiga continua até a nova ser marcada como ativa, então dá para voltar.
6. **Atualizar a cada patch.** Depois de cada patch do jogo, rodar de novo o script, conferir origem e licença dos arquivos que mudaram, validar e só então ativar a versão nova. A anterior fica disponível para reverter.

| Dado do guia | Tabela no Supabase | Fase |
| --- | --- | --- |
| `areas.json` + `names-pt.json` (areas) | `catalog_areas` | 1 |
| `guide.json` + `en/guide.json` | `catalog_guide_steps` | 1 |
| `campaign-bonuses.json` | `catalog_bonuses` | 1 |
| `quests.json` (depois de limpar atos 5/6 e o PT) | `catalog_quests` | 1 ou 2 |
| `names-pt.json` (bases, uniques, classes) | `catalog_names` | 3 |
| `craft/*`, `regex/*` | `catalog_craft_mods` | 3, depois da licença |
| `anoints.json`, `augments.json` | `catalog_anoints`, `catalog_augments` | 3, depois da licença |
| `atlas-maps.json`, `map-mods.json` | `catalog_maps`, `catalog_map_mods` | 3 |

## Banco local SQLite

O SQLite é a fonte local e a fila de envio. Toda escrita do app grava o dado e uma linha na outbox na mesma transação, então nada se perde sem internet.

```sql
create table meta (key text primary key, value text);
-- device_id, user_id vinculado, cursor de pull, versao do catalogo local

create table characters (
  id text primary key,              -- uuid gerado no PC
  name text not null,
  class text,
  ascendancy text,
  level integer,
  main_skill text,
  support_gems text,                -- json
  league text,
  is_active integer not null default 0,
  revision integer not null default 1,
  updated_at text not null,         -- ISO, relogio do PC
  deleted_at text
);

create table gear (
  id text primary key,
  character_id text not null references characters(id),
  slot text not null,               -- Weapon, Offhand, Helm, BodyArmour, ...
  raw_text text not null,           -- texto copiado, como veio
  game_lang text,                   -- en | pt
  parsed text not null,             -- ParsedItem do guia (json)
  ggg_item text,                    -- item no formato GGG (json)
  revision integer not null default 1,
  updated_at text not null,
  deleted_at text,
  unique (character_id, slot)
);

create table area_events (
  id text primary key,
  area_id text not null,            -- ex.: g1_2
  area_level integer,
  event_type text not null,         -- area | level | death | login
  character_name text,
  occurred_at text not null,
  sent integer not null default 0
);

create table current_state (
  id integer primary key check (id = 1),
  area_id text,
  area_level integer,
  active_character_id text,
  updated_at text
);

create table bonus_progress (
  bonus_id text primary key,        -- id do catalog_bonuses
  done integer not null default 0,
  updated_at text not null
);

create table outbox (
  op_id text primary key,           -- uuid: chave de idempotencia
  entity text not null,             -- character | gear | area_event | state | bonus
  entity_id text not null,
  op text not null,                 -- upsert | delete | append
  payload text not null,            -- json
  base_revision integer,            -- revisao do servidor que o PC conhecia
  created_at text not null,
  attempts integer not null default 0,
  last_error text
);

create table catalog_cache (
  kind text not null,               -- areas | guide_steps | bonuses
  id text not null,
  payload text not null,
  catalog_version text not null,
  primary key (kind, id)
);
```

## Supabase: tabelas e RLS

Nova migração `supabase/migrations/003_companion_and_catalog.sql`. As tabelas de usuário têm RLS ligado com leitura só do dono; escrita só pela API com service role, como já é feito com `ggg_connections`.

```sql
-- Dispositivos vinculados
create table public.companion_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text,
  token_hash text not null unique,   -- sha256 do token; o token nunca fica salvo
  app_version text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz,
  revoked_at timestamptz
);

create table public.device_link_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code_hash text not null unique,
  expires_at timestamptz not null,   -- 10 minutos
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Personagens manuais
create table public.companion_characters (
  id uuid primary key,               -- mesmo uuid do PC
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  class text,
  ascendancy text,
  level integer,
  main_skill text,
  support_gems jsonb not null default '[]',
  league text,
  is_active boolean not null default false,
  ggg_character_id text,             -- liga ao personagem oficial quando houver OAuth
  revision integer not null default 1,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index companion_one_active_character
  on public.companion_characters(user_id) where is_active and deleted_at is null;

create table public.companion_gear (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  character_id uuid not null references public.companion_characters(id) on delete cascade,
  slot text not null,
  raw_text text not null,
  game_lang text,
  parsed jsonb not null,
  ggg_item jsonb,
  revision integer not null default 1,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (character_id, slot)
);

-- Area atual e historico
create table public.companion_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  area_id text,
  area_level integer,
  active_character_id uuid,
  device_id uuid references public.companion_devices(id),
  observed_at timestamptz not null,
  updated_at timestamptz not null default now()
);

create table public.companion_area_events (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id uuid references public.companion_devices(id),
  area_id text,
  area_level integer,
  event_type text not null,
  character_name text,
  occurred_at timestamptz not null
);

create table public.companion_bonus_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  bonus_id text not null,
  done boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, bonus_id)
);

-- Idempotencia do sync
create table public.companion_sync_ops (
  op_id uuid primary key,
  device_id uuid not null references public.companion_devices(id) on delete cascade,
  received_at timestamptz not null default now(),
  result text not null               -- applied | duplicate | conflict | rejected
);

-- Catalogo
create table public.catalog_versions (
  id uuid primary key default gen_random_uuid(),
  source_repo text not null default 'zahduk/guia-do-exilado',
  source_commit text not null,
  is_active boolean not null default false,
  imported_at timestamptz not null default now()
);

create table public.catalog_areas (
  version_id uuid not null references public.catalog_versions(id) on delete cascade,
  area_id text not null,
  act integer,
  name_en text not null,
  name_pt text,
  town boolean not null default false,
  level_min integer,
  level_max integer,
  primary key (version_id, area_id)
);

create table public.catalog_guide_steps (
  version_id uuid not null references public.catalog_versions(id) on delete cascade,
  step_id text not null,             -- a1-02
  act integer not null,
  position integer not null,
  area_id text not null,
  kind text,                         -- boss | quest | travel
  title_pt text,
  title_en text,
  target_area_id text,
  notes jsonb not null default '{}', -- {pt:[], en:[]}
  rewards jsonb not null default '[]',
  primary key (version_id, step_id)
);

create table public.catalog_bonuses (
  version_id uuid not null references public.catalog_versions(id) on delete cascade,
  bonus_id text not null,
  act integer,
  area_id text,
  category text,
  title text,
  how text,
  value numeric,
  primary key (version_id, bonus_id)
);

create table public.catalog_quests (
  version_id uuid not null references public.catalog_versions(id) on delete cascade,
  quest_id text not null,
  act text,
  name_en text not null,
  name_pt text,
  optional boolean,
  reward_en text,
  reward_pt text,
  area_id text,                      -- preenchido na limpeza, quando possivel
  pt_reviewed boolean not null default false,
  primary key (version_id, quest_id)
);

-- RLS
alter table public.companion_devices enable row level security;
alter table public.device_link_codes enable row level security;
alter table public.companion_characters enable row level security;
alter table public.companion_gear enable row level security;
alter table public.companion_state enable row level security;
alter table public.companion_area_events enable row level security;
alter table public.companion_bonus_progress enable row level security;
alter table public.companion_sync_ops enable row level security;

create policy "companion_characters_select_own" on public.companion_characters
  for select using (auth.uid() = user_id);
create policy "companion_gear_select_own" on public.companion_gear
  for select using (auth.uid() = user_id);
create policy "companion_state_select_own" on public.companion_state
  for select using (auth.uid() = user_id);
create policy "companion_area_events_select_own" on public.companion_area_events
  for select using (auth.uid() = user_id);
-- devices, link codes e sync_ops: sem policy para cliente, so service role

-- Catalogo: leitura para usuarios logados; escrita so pelo script com service role
alter table public.catalog_versions enable row level security;
alter table public.catalog_areas enable row level security;
alter table public.catalog_guide_steps enable row level security;
alter table public.catalog_bonuses enable row level security;
alter table public.catalog_quests enable row level security;
create policy "catalog_areas_read" on public.catalog_areas
  for select to authenticated using (true);
```

Guardar só o hash do token e do código de vínculo segue a mesma ideia da criptografia dos tokens GGG em `lib/crypto.ts`: um vazamento do banco não entrega credencial utilizável.

## Sincronização

```mermaid
sequenceDiagram
  participant app as Companion
  participant sql as SQLite
  participant api as Luminarch API
  participant sb as Supabase
  app->>sql: grava evento + outbox (uma transação)
  app->>api: POST /api/companion/sync {ops, cursor}
  api->>sb: token do dispositivo, aplica ops idempotentes
  sb-->>api: resultado por op + mudanças desde cursor
  api-->>app: {results, changes, nextCursor, catalogVersion}
  app->>sql: remove ops aplicadas, aplica changes
```

- Envio: logo após cada evento (com espera de 2 s para juntar vários), a cada 30 s se houver fila, e ao abrir o app.
- Lote de até 100 ops por chamada, em ordem de criação.
- Idempotência: cada op tem `op_id` uuid. Se o servidor já viu o `op_id`, responde `duplicate` e o PC tira da fila.
- Offline: se falhar, a op fica na fila e tenta de novo com espera crescente (5 s, 15 s, 1 min, até 10 min).
- Eventos de área, nível e morte são só acréscimo: nunca conflitam. O estado atual da área usa o `observed_at` mais recente.
- Personagem e equipamento: cada registro tem `revision`. O PC manda `base_revision`; se o servidor estiver numa revisão maior, a op volta como `conflict` com a versão do servidor.
- Regra de conflito: vence a alteração mais recente por slot de equipamento ou por personagem. O PC guarda a versão perdedora no histórico e mostra um aviso simples.
- Exclusões viram `deleted_at` (tombstone), para o outro lado também apagar.
- Volta do servidor: personagens e equipamento alterados em outro PC ou no dashboard, e a versão do catálogo. Se o catálogo mudou, o PC baixa as áreas para mostrar o nome da área atual.

## Autenticação: OAuth da GGG e vínculo do dispositivo

Decidido: o executável usa o cliente OAuth público oficial da GGG, no modo adequado a um app de desktop (PKCE). O segredo do app web (`GGG_CLIENT_SECRET`) não entra no exe. O fluxo pode começar no companion e terminar no poe2ai, que troca o código e emite o token do dispositivo ligado à conta Luminarch que já tem essa conexão GGG.

```mermaid
sequenceDiagram
  participant app as Companion
  participant ggg as OAuth da GGG
  participant api as Luminarch API
  participant user as Dashboard
  app->>ggg: abre o login oficial (cliente público, PKCE)
  ggg->>api: callback com o code
  api-->>app: deviceId + deviceToken, se a conta Luminarch já existe
  user->>api: alternativa: POST /api/companion/link-codes
  api-->>user: código ABCD-1234, vale 10 min
  user->>app: cola o código no companion
  app->>api: POST /api/companion/link {code, deviceName}
  api-->>app: {deviceId, deviceToken}
  app->>api: POST /api/companion/sync  Authorization: Bearer <deviceToken>
```

- O código de vínculo continua útil quando a pessoa ainda não conectou a conta GGG, ou quando o callback do OAuth não achar uma conta Luminarch. É de uso único, expira em 10 minutos e tem limite de tentativas por IP (usa o `consume_rate_limit` que já existe).
- O token do dispositivo fica no `safeStorage` do Electron (criptografia do Windows). No servidor fica só o sha256.
- O dashboard ganha uma seção "Luminarch Companion" com gerar código, lista de PCs vinculados e "revogar".
- O token do dispositivo só dá acesso aos endpoints `/api/companion/*` daquele usuário. Não dá acesso à service role.
- O ChatGPT (plugin MCP, e as Actions enquanto existirem) não recebe o token do dispositivo nem o `GGG_CLIENT_SECRET`.

## Endpoints, OpenAPI e ferramentas MCP

As rotas HTTP abaixo sustentam o companion e também as ferramentas do servidor MCP. Depois que o plugin do ChatGPT estiver no ar, o modelo chama essas ferramentas MCP, e não precisa mais das Actions. O OpenAPI permanece enquanto a migração não terminar.

| Endpoint ou ferramenta | Quem chama | Para quê |
| --- | --- | --- |
| `POST /api/companion/link-codes` | Dashboard (sessão) | Gera o código de vínculo |
| `POST /api/companion/link` | Companion | Troca o código por token do dispositivo |
| `POST /api/companion/sync` | Companion | Envia a outbox e recebe mudanças |
| `GET /api/companion/context` (MCP: `get_companion_context`) | ChatGPT | Área atual, ato, passos do guia e bônus |
| `GET /api/companion/characters` (MCP: `list_companion_characters`) | ChatGPT | Personagens manuais e qual está ativo |
| `GET /api/companion/characters/{id}/gear` (MCP: `get_companion_gear`) | ChatGPT | Equipamento manual no formato GGG |
| `GET /api/catalog/areas/{areaId}` (MCP: `get_catalog_area`) | ChatGPT | Dados de uma área com passos e bônus |
| `POST /api/catalog/parse-item` (MCP: `parse_item_text`) | ChatGPT | Lê um texto de item colado (Ctrl+Alt+C) com o parser no servidor |
| `GET /api/catalog/search?q=&type=` (MCP: `search_catalog`) | ChatGPT | Busca no catálogo (fase 3) |
| `POST /api/analysis/upgrade-path` (MCP: `prepare_upgrade_path`) | ChatGPT | Passa a usar equipamento manual e contexto de área |

### GET /api/companion/context

```js
// Parametros: userId (query, como nos endpoints atuais)
{
  "area": {
    "id": "g1_2",
    "nameEn": "Clearfell",
    "namePt": "Clearfell",
    "act": 1,
    "areaLevel": 2,
    "observedAt": "2026-12-03T21:40:12-03:00",
    "ageSeconds": 95
  },
  "guideSteps": [
    {
      "stepId": "a1-05",
      "kind": "boss",
      "titlePt": "Derrote Beira of the Rotten Pack",
      "titleEn": "...",
      "notes": ["Ative o waypoint de Clearfell."],
      "rewards": [{ "quest": "Beira", "items": "+10% Cold Resistance", "from": "Beira" }]
    }
  ],
  "bonuses": [
    { "bonusId": "...", "title": "+10% Cold Resistance", "how": "...", "done": false }
  ],
  "nextSteps": [{ "stepId": "a1-06", "areaId": "g1_4", "titlePt": "..." }],
  "activeCharacter": { "id": "...", "name": "...", "class": "Monk", "level": 6 },
  "source": "companion",
  "stale": false,
  "catalogVersion": "35a78c9"
}
```

Se nenhum companion enviou área, responde 200 com `area: null` e uma nota dizendo que o ChatGPT deve perguntar ao jogador onde ele está, ou aceitar um nome de área e chamar `get_catalog_area`. `stale` fica true quando a última área tem mais de 30 minutos.

### POST /api/catalog/parse-item

```js
// Corpo: { "text": "Item Class: Helmets\\nRarity: Rare\\n..." }
// O servidor usa item-lang.ts (se o texto estiver em portugues) e parseItem.
{
  "ok": true,
  "gameLang": "pt",
  "parsed": { /* ParsedItem do guia */ },
  "gggItem": { /* formato de lib/ggg/mock.ts, sem inventoryId se nao houver slot */ },
  "modDetails": [
    { "kind": "prefix", "tier": 3, "text": "+52 to maximum Life", "roll": 0.61 }
  ]
}
```

Esta rota existe para o MCP: o jogador cola o texto do Ctrl+Alt+C no ChatGPT e a ferramenta devolve o item interpretado, sem depender do companion.

### GET /api/companion/characters/{id}/gear

```js
{
  "character": {
    "id": "5f0c...",
    "name": "Meu Monk",
    "realm": "poe2",
    "class": "Monk",
    "ascendancy": "Invoker",
    "league": "Standard",
    "level": 42,
    "equipment": [
      {
        "id": "gear-...",
        "name": "Crackling Circlet",
        "typeLine": "Phrecia Circlet",
        "baseType": "Phrecia Circlet",
        "identified": true,
        "itemLevel": 45,
        "frameType": 2,
        "realm": "poe2",
        "inventoryId": "Helm",
        "requirements": [{ "name": "Level", "values": [["33", 0]] }],
        "properties": [{ "name": "Energy Shield", "values": [["88", 1]] }],
        "implicitMods": [],
        "explicitMods": ["+52 to maximum Life", "+27% to Fire Resistance"],
        "runeMods": [],
        "enchantMods": [],
        "corrupted": false,
        "gemSockets": []
      }
    ],
    "jewels": [],
    "skills": [],
    "passives": null,
    "metadata": { "version": "poe2", "source": "companion-manual" }
  },
  "modDetails": {
    "gear-...": [
      { "kind": "prefix", "tier": 3, "text": "+52 to maximum Life", "roll": 0.61 }
    ]
  },
  "updatedAt": "2026-12-03T21:45:00-03:00"
}
```

A parte `character` segue o formato de `MOCK_CHARACTER_EQUIPMENT` em `lib/ggg/mock.ts`, então o ChatGPT vê o mesmo formato com ou sem OAuth. `modDetails` é extra e traz tier e qualidade do roll que só o Ctrl+Alt+C tem.

### POST /api/companion/sync

```js
// Authorization: Bearer <deviceToken>
{
  "deviceId": "...",
  "appVersion": "0.1.0",
  "cursor": "2026-12-03T21:30:00Z",
  "ops": [
    { "opId": "uuid", "entity": "area_event", "op": "append",
      "payload": { "id": "uuid", "areaId": "g1_2", "areaLevel": 2,
                   "eventType": "area", "occurredAt": "2026-12-03T21:40:12-03:00" } },
    { "opId": "uuid", "entity": "gear", "op": "upsert", "baseRevision": 3,
      "payload": { "id": "uuid", "characterId": "uuid", "slot": "Helm",
                   "rawText": "...", "parsed": {}, "updatedAt": "..." } }
  ]
}

// Resposta
{
  "results": [
    { "opId": "uuid", "result": "applied" },
    { "opId": "uuid", "result": "conflict", "server": { "revision": 4, "payload": {} } }
  ],
  "changes": { "characters": [], "gear": [], "bonusProgress": [] },
  "nextCursor": "2026-12-03T21:45:01Z",
  "catalogVersion": "35a78c9"
}
```

### upgrade-path enriquecido

```js
// POST /api/analysis/upgrade-path, campos novos opcionais no corpo
{
  "goal": "campaign",
  "useCompanionData": true,
  "companionCharacterId": "uuid"
}

// Resposta com campos novos
{
  "mode": "companion",
  "character": { /* formato GGG, com equipment manual */ },
  "context": { /* area atual e passos do guia, igual ao /context */ },
  "gearSummary": {
    "resistances": { "fire": 41, "cold": 60, "lightning": 22, "chaos": -10 },
    "life": 612,
    "openSlots": ["Ring2"],
    "lowTierMods": [{ "slot": "Boots", "text": "...", "tier": 6 }]
  },
  "comparison": null,
  "detectedProblems": [],
  "upgradePriorities": [],
  "marketQueriesSuggested": [],
  "poeNinjaComparisonsSuggested": [],
  "confidence": "medium",
  "notes": []
}
```

### Adições no OpenAPI e no MCP

```js
// public/openapi.json: novas entradas em "paths" (enquanto as Actions existirem)
"/api/companion/context": {
  "get": {
    "operationId": "getCompanionCurrentContext",
    "summary": "Get the player's current area, act, guide steps and permanent bonuses"
  }
},
"/api/catalog/areas/{areaId}": {
  "get": { "operationId": "getCatalogArea" }
},
"/api/catalog/parse-item": {
  "post": { "operationId": "parseItemText",
            "summary": "Parse a Ctrl+Alt+C item text pasted by the user" }
}

// Ferramentas MCP equivalentes, no servidor do plugin do ChatGPT:
// get_companion_context, list_companion_characters, get_companion_gear,
// get_catalog_area, parse_item_text, search_catalog, prepare_upgrade_path

// Os endpoints de dispositivo (link, link-codes, sync) NAO entram no OpenAPI
// nem no MCP, para o ChatGPT nao tentar chama-los.
```

## Do Ctrl+Alt+C para o formato de item do poe2ai

O conversor existe em dois lugares: no companion, para mostrar o último item copiado e gravar o slot; e no servidor do Luminarch, para a ferramenta MCP `parse_item_text`. Entrada: texto copiado, traduzido por `item-lang.ts` se o cliente for em português, e lido por `parseItem` de `item-parser.ts`. Saída: objeto de item igual ao de `mockItem` em `lib/ggg/mock.ts`.

| ParsedItem (guia) | Item GGG (poe2ai) | Regra |
| --- | --- | --- |
| name, base | name, typeLine, baseType | Raro/unique: name = nome, typeLine = base. Normal/mágico: name vazio, typeLine = nome com afixos |
| rarity | frameType | Normal 0, Magic 1, Rare 2, Unique 3, Gem 4 |
| itemLevel | itemLevel | Direto |
| unidentified | identified | Invertido |
| properties `[{label, value}]` | properties `[{name, values}]` | label vira name; valor vira values `[[valor, tipo]]` |
| attrs + levelReq | requirements | Level, Str, Dex, Int |
| mods kind implicit | implicitMods | Texto da linha, sem o cabeçalho `{ ... }` |
| mods kind prefix/suffix/explicit/desecrated | explicitMods | Junta as linhas de cada mod |
| mods kind rune | runeMods | Campo extra, o mock não tem |
| mods kind enchant | enchantMods | Campo extra |
| corrupted, mirrored | corrupted, mirrored | Direto |
| sockets | gemSockets / sockets | Conta os sockets de runa |
| slot escolhido pelo usuário | inventoryId | Weapon, Offhand, Weapon2, Offhand2, Helm, BodyArmour, Gloves, Boots, Amulet, Ring, Ring2, Belt, Flask, Charm |
| texto original | (`companion_gear.raw_text`) | Guardado para reprocessar se o parser melhorar |
| tier, roll, origin, faixa | modDetails | Fora do formato GGG, num bloco separado |

- O mock usa Weapon, Helm, BodyArmour, Gloves, Boots, Amulet, Ring, Ring2 e Belt. Os outros slots entram como valores novos, então vale confirmar os nomes que a API oficial da GGG usa para offhand, frascos e charms antes de fixar.
- O Ctrl+C simples não traz tiers. O app e o MCP aceitam os dois, mas marcam `advanced: false` quando não há tier.
- Linhas que o tradutor de português não consegue traduzir ficam como vieram (o próprio `item-lang.ts` faz isso) e aparecem na janela para o usuário conferir.

## ChatGPT, plugin e instruções

Decidido: o ChatGPT continua sendo a superfície da conversa. A migração do GPT com Actions para um plugin do ChatGPT com servidor MCP está em andamento no poe2ai (PR de cloud agent, prazo 11/12/2026, horário de Brasília, America/Sao_Paulo). O bloco abaixo entra nas instruções do plugin (e, até a migração acabar, no texto de `docs/gpt-builder-setup.md`).

```
O ChatGPT e a superficie da conversa. Use as ferramentas MCP do Luminarch (ou as Actions enquanto a migracao nao terminar).
Nunca peca ao usuario POESESSID, cookies, senhas ou tokens. O login da GGG acontece no Luminarch Companion, com o cliente OAuth publico oficial. O codigo de vinculo, se precisar, e gerado no dashboard e digitado no app, nunca no chat.
Luminarch Companion (opcional): registra a area atual pelo Client.txt e o ultimo item que o jogador copiou com Ctrl+Alt+C. Quando a pergunta for sobre missoes, o que fazer agora ou bonus da campanha, chame get_companion_context. Se area vier null ou stale for true, pergunte em que area ele esta e chame get_catalog_area.
Se o usuario colar o texto de um item (Ctrl+C ou Ctrl+Alt+C) no chat, chame parse_item_text. Nao tente interpretar o item so com o que o modelo lembra.
Quando a pergunta for sobre personagem, build ou upgrades, chame list_companion_characters e get_companion_gear. Se a conta GGG tambem estiver conectada, compare o equipamento oficial com o manual e diga qual e mais recente.
Dados do catalogo vem do Guia do Exilado (MIT, credito ao zahduk). Nao invente recompensas de missao que nao estejam na resposta.
```

## Fases, MVP e esforço

A fase 1 do companion fica atrás do PR do MCP. Esse PR é o pré-requisito, com prazo de 11/12/2026 (horário de Brasília, America/Sao_Paulo).

| Fase | Entrega | Esforço |
| --- | --- | --- |
| 0. Servidor MCP (em andamento) | PR no poe2ai (cloud agent): plugin do ChatGPT com servidor MCP. A fase 1 do companion só começa quando este PR estiver pronto. Prazo 11/12/2026. | Já em curso, prazo 11/12/2026 |
| 1. Catálogo, parser e companion MVP | Depois do MCP: script de catálogo, parser no servidor, ferramentas MCP de área/missão/parse de item, OAuth público no exe, vínculo do dispositivo, janela pequena do Luminarch Companion (status, personagem, última área, último item) e sync da área atual | 7 a 10 dias, depois do MCP |
| 2. Personagem manual + equipamento | Criação e troca do personagem na mesma janela, atribuição de slot ao item copiado, tabelas companion_characters e companion_gear, sync com conflito, ferramentas MCP de personagens e gear | 5 a 8 dias |
| 3. Análise | upgrade-path com equipamento manual, gearSummary, comparação com OAuth, catálogo de mods, anoints e runas (depois da licença), search_catalog | 5 a 7 dias |

Estimativas para uma pessoa trabalhando com apoio de agentes, sem contar o PR do MCP, nem a revisão e os testes do Duda jogando. A fase 2 ficou um pouco menor porque a janela é simples e não há overlay. A fase 1 já deixa o ChatGPT responder "estou em Clearfell, o que faço?" e ler um item colado no chat.

### Critérios de pronto da fase 1

1. O PR do MCP está pronto e o ChatGPT usa as ferramentas do Luminarch.
2. Script de catálogo roda duas vezes seguidas sem duplicar, valida as ligações de área e documenta o caminho de atualização a cada patch.
3. `parse_item_text` no servidor interpreta um texto de Ctrl+Alt+C colado no chat, em inglês e em português.
4. O Luminarch Companion acha o Client.txt, mostra status, personagem, última área e último item, e funciona offline com a fila de envio.
5. OAuth público da GGG e o vínculo por código funcionam. Revogar o dispositivo no dashboard bloqueia o envio.
6. `get_companion_context` devolve os passos e as recompensas da área atual quando o companion está vinculado.

## Riscos e cuidados

| Risco | Impacto | Como reduzir |
| --- | --- | --- |
| Regras da GGG para apps de terceiros | App bloqueado ou conta em risco | Só ler o Client.txt e a área de transferência depois de uma ação do jogador. Não ler memória, não ler a tela, não enviar teclas ao jogo e não ter overlay. O jogador aperta o próprio Ctrl+Alt+C. O exe usa só o OAuth público oficial. |
| Origem e licença dos dados | Restrição se o Luminarch for público ou comercial | Antes de publicar o catálogo, confirmar a origem de cada arquivo (arquivos do jogo, poe2db, poe.re ou texto próprio do guia). Levar LICENSE e NOTICE.md, com crédito MIT ao zahduk. O NOTICE cita o poe.re, cuja licença limita uso público, mas não traz o texto da licença. Deixar regex e craft de fora até confirmar. Considerar contactar o zahduk; até 03/12/2026 isso ainda não foi feito. |
| Atualização a cada patch | Catálogo ou parser quebrados depois de um patch | Versões de catálogo com volta para a anterior, script com validação e um passo claro depois de cada patch do jogo. Hoje o guide.json vai até o ato 4, mas o quests.json ainda lista atos 5 e 6. |
| Mudança no formato do Client.txt | Área atual para de ser detectada | Regex isoladas num módulo, teste com arquivo de log de exemplo, aviso na janela quando o log existe mas nenhuma área é lida. |
| quests.json com PT desalinhado | ChatGPT dá nome ou recompensa errada | Fase 1 usa o guide.json. O quests.json entra só depois de revisão, marcado com pt_reviewed. |
| userId nas Actions ou no MCP | Quem tiver a chave e um userId lê os dados daquele usuário | Risco que já existe hoje e cresce com os dados do companion. O plugin MCP é a hora de avaliar um token por usuário. |
| Atraso no PR do MCP | A fase 1 do companion não começa no prazo | Acompanhar o prazo de 11/12/2026. Não abrir trabalho grande do companion antes desse PR estar pronto. |
| Produção e deploy | Funcionalidade pronta mas não publicada | Conferir o deploy da Vercel do poe2ai antes da fase 1. |
| Dois PCs ou dashboard editando | Conflito de equipamento | Revisão por registro, vence o mais recente, versão perdedora guardada. |

## O que ainda está em aberto

Só falta uma decisão de produto para começar a fase 1, depois do PR do MCP.

| Pergunta | Opções | Situação |
| --- | --- | --- |
| Onde fica o código do Luminarch Companion? | Repositório separado (`poe2ai-companion`), para não misturar o build do Electron com o deploy da Vercel; ou pasta `companion/` dentro do poe2ai, para manter tudo junto. | Em aberto |

Cuidado que não é uma decisão de fork, mas ainda merece um passo: considerar contactar o zahduk sobre o reaproveitamento dos módulos e dos dados, com o crédito MIT. Até 03/12/2026 ele ainda não foi contactado.

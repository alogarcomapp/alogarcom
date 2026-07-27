# Alô Garçom — instruções pro Claude Code

## Sobre o projeto
App React Native (Expo) que conecta garçons/camareiras a restaurantes
e hotéis que precisam de profissionais extras. Backend no Supabase.

## Stack
- React Native + Expo **SDK 54 fixo** (managed workflow) — não atualizar
  sem ler o motivo abaixo
- Expo Router (file-based routing)
- Nativewind (Tailwind CSS)
- Supabase (auth, database, realtime, edge functions, storage)
- TypeScript strict

**Por que SDK 54 e não uma versão mais nova:** desde maio/2026 a Apple está
sem aprovar novas versões do Expo Go na App Store — a versão pública só
roda até o SDK 54. Se o projeto subir de SDK, o Expo Go da App Store para
de abrir o app ("Project incompatible with this version of Expo Go"), e a
única saída pra testar em iPhone físico vira `eas go` + TestFlight (exige
Apple Developer Program pago, US$99/ano). No Android não tem esse
problema. Se for atualizar o SDK, use `npx expo install expo@<versão>`
seguido de `npx expo install --fix` (não dá pra trocar as versões na mão,
o versionamento de `expo-router`/RN/etc. não segue o número do SDK).

## Setup local
1. `npm install` — o `.npmrc` do projeto já ativa `legacy-peer-deps=true`,
   necessário por um conflito de peer deps entre `expo-router` e as libs
   web dele (`@radix-ui/*` vs `react-dom`), sem relação com o app em si
2. Copiar `.env.example` pra `.env` e preencher `SUPABASE_URL` e
   `SUPABASE_ANON_KEY` (Supabase Dashboard → Project Settings → API). Sem
   isso o app quebra no boot (`lib/supabase.ts` lança erro de propósito)
3. `npx expo start` — se aparecer um erro sobre falha ao instalar o
   "React Native DevTools", pode ignorar: é cosmético (o shell Electron do
   debugger não tem as libs gráficas necessárias no Linux/WSL), não afeta
   o funcionamento do Metro. **Não** setar `EXPO_UNSTABLE_HEADLESS=1` pra
   silenciar isso — essa flag também desliga o QR code e o menu
   interativo do terminal
4. Rodando de dentro do WSL2 (rede isolada atrás de NAT) ou testando fora
   da mesma rede do celular: `npx expo start --tunnel`

## Estrutura atual
- `app/index.tsx` — rota raiz, faz duas checagens em sequência: (1) sem
  `session` → `/login`; (2) com `session`, busca se já existe linha em
  `empresas`/`prestadores` (conforme `role`) — se não existir, manda pra
  `/completar-empresa` ou `/completar-prestador`; se existir, manda pro
  grupo de tabs certo. Enquanto carrega, mostra spinner. Essa checagem
  existe porque `signUp` sozinho **não** cria a linha em
  `empresas`/`prestadores` (só `profiles`, via trigger) — ver decisão
  abaixo sobre confirmação de e-mail
- `app/(auth)/login.tsx` — funcional; após `signIn` com sucesso dá
  `router.replace('/')` (sem isso a tela ficava parada, sessão atualizada
  mas sem navegar)
- `app/(auth)/cadastro-empresa.tsx`, `cadastro-prestador.tsx` — só criam a
  conta (nome, e-mail, senha) via `signUp`. **Não** coletam mais os dados
  de negócio (CNPJ, zona, especialidade etc.) — isso foi movido pra
  `completar-empresa.tsx`/`completar-prestador.tsx` de propósito, porque se
  o projeto remoto exige confirmação de e-mail (exige, no momento — ver
  abaixo), `signUp` devolve `session: null` e não dá pra gravar em
  `empresas`/`prestadores` ainda (RLS exige `auth.uid() = id`, e sem sessão
  não tem `auth.uid()`). Juntar os dois formulários levou a um bug real:
  contas criadas enquanto a confirmação estava pendente ficavam com
  `profiles.role` preenchido (via trigger) mas sem linha em
  `empresas`/`prestadores`, e qualquer insert em `chamados` quebrava com
  violação de foreign key. A tela de cadastro só navega pra
  `completar-*` quando já existe `session` (confirmação desligada ou
  usuário já confirmado); senão mostra "confirme seu e-mail"
- `app/(auth)/completar-empresa.tsx`, `completar-prestador.tsx` — coletam
  os dados de negócio e inserem em `empresas`/`prestadores`. `index.tsx`
  redireciona pra cá sempre que `role` existe mas a linha correspondente
  ainda não — cobre tanto quem acabou de confirmar o e-mail quanto contas
  antigas que ficaram incompletas por esse bug
- `lib/errors.ts` — `getErrorMessage(error, fallback)`: os catch de
  formulário usavam `error instanceof Error ? error.message : fallback`,
  mas isso mascarava o erro real do Supabase em alguns casos (mostrava só
  o fallback genérico) — agora lê `.message` diretamente do objeto do
  erro, que é onde o supabase-js sempre coloca a mensagem
- `app/(tabs-empresa)/`, `app/(tabs-prestador)/` — dois grupos de tabs
  separados (não um grupo único condicional por role — decisão consciente,
  já que os fluxos de empresa e prestador têm pouca sobreposição). Cada um
  tem `_layout.tsx` (Tabs) e `perfil.tsx` (mostra e-mail + botão Sair). O
  botão Sair dá `router.replace('/login')` direto — **não** usar
  `router.replace('/')` aqui: o redirect por `role` em `index.tsx` lê o
  contexto de auth, que ainda não terminou de atualizar logo após
  `signOut()`, e manda de volta pro mesmo grupo de tabs (bug já visto e
  corrigido)
  - `(tabs-empresa)/index.tsx` — formulário "Abrir chamado" (especialidade,
    zona pré-preenchida com a zona cadastrada da empresa, valor) + lista
    "Meus chamados" (`select` filtrado por `empresa_id`). Insere direto em
    `chamados` do client (RLS permite, `chamados_insert_empresa_own`)
  - `(tabs-prestador)/index.tsx` — lista chamados com `status = 'aberto'`
    (a RLS `chamados_select_prestador_relevante` já filtra por
    especialidade do prestador automaticamente) e depois filtra no client
    pelas `zonas` do prestador — a RLS não filtra por zona, só a
    especialidade. Aceitar faz `update` condicionado a
    `status='aberto' and prestador_id is null` e confere se a query
    retornou linha: se não retornou, outro prestador já aceitou primeiro
    (a policy `chamados_update_prestador_aceite` é quem garante a
    atomicidade — o client só lê o resultado). Ao aceitar, também seta
    `prestadores.status = 'ocupado'`
  - **Decisões tomadas sem confirmar, revisar se não for isso que você
    quer:** `horario` do chamado é sempre `now()` (não existe campo de
    horário no formulário — "chamado pra horário próximo" virou "sempre
    imediato" pra não precisar de time picker); ainda **não existe** toggle
    online/offline do prestador (o status só muda pra `ocupado` ao aceitar,
    nunca volta sozinho pra `online` — depende da tela de finalizar turno,
    que também não existe ainda)
- `app/_layout.tsx` — root layout, envolve tudo com `AuthProvider`
- `lib/supabase.ts` — client do Supabase (sessão persistida via
  `expo-secure-store`; **não funciona no modo `--web`**, só em
  iOS/Android/Expo Go — é uma limitação conhecida da lib, não bug do app)
- `lib/auth.tsx` — `AuthProvider` + hook `useAuth()`, expõe `user`, `role`
  (lido de `profiles`, não de `user_metadata` — motivo: RLS precisa de uma
  fonte que o usuário não edite sozinho), `signIn`, `signUp` (recebe
  `email`, `password`, `role`, `nome`; devolve `{ session, user }` pra quem
  chama decidir se já dá pra gravar em `empresas`/`prestadores`), `signOut`

Pendente: abrir/aceitar chamado já funciona ponta a ponta, mas só o
`insert`/`update` direto na tabela — nenhuma Edge Function criada ainda,
então hold de crédito, confirmação de chegada (manual e automática após
10 min), reabertura + penalidade (no-show 15 min), estorno + multa e
pagamento Pix **não existem**. Toggle online/offline do prestador também
não existe (ver decisão acima). Confirmação de e-mail no projeto remoto
ainda redireciona pra `localhost` após confirmar (Site URL do Supabase
Dashboard não configurada pro contexto do app) — não bloqueia o teste
porque a confirmação em si acontece antes do redirect quebrar, mas vale
ajustar antes de produção.

## Banco de dados
Schema já criado e aplicado no projeto Supabase remoto via
`supabase/migrations/` (7 arquivos numerados, rodar em ordem com
`npx supabase db push`). Também existe um `supabase/migrations/all.sql`
consolidado só pra colar manualmente no SQL Editor — não deixar a
Supabase CLI rodar esse arquivo junto, ele duplicaria as migrations.

Tabelas: `profiles` (role empresa/prestador, criada automaticamente por
trigger `on_auth_user_created` em `auth.users`), `empresas`, `prestadores`,
`chamados`, `transacoes`, `avaliacoes`. RLS habilitada em todas — importante:
`transacoes` só tem policy de SELECT, então hold/pagamento/estorno/multa/
penalidade têm que ser escritos por uma Edge Function com service role,
nunca direto do client.

## Convenções
- Componentes: PascalCase, um por arquivo, em /components
- Hooks: camelCase com prefixo "use", em /hooks
- Tipos do banco: gerar com `npx supabase gen types typescript` (ainda não
  gerado neste projeto)
- Edge Functions: uma pasta por função em /supabase/functions
- Commits: conventional commits (feat:, fix:, chore:)
- Branches: feature/nome-da-feature, fix/nome-do-bug

## Cores do app
- Primária (teal): #0F6E56
- Primária escura: #085041
- Primária clara: #E1F5EE
- Destaque (âmbar): #EF9F27
- Destaque clara: #FAEEDA

Já configuradas em `tailwind.config.js` como `primary`, `primary-dark`,
`primary-light`, `accent`, `accent-light`.

## Regras de negócio importantes
- Chamado é sempre pra horário próximo, não permite agendamento futuro
- Primeiro prestador a aceitar leva o chamado
- Ao aceitar, o crédito da empresa fica reservado (hold)
- Empresa confirma chegada do prestador (sem geolocalização)
- Confirmação automática após 10 min sem resposta da empresa
- Prestador que não aparece em 15 min: chamado reabre + penalidade
- Empresa cancela após aceite: estorno + multa de 1h pro prestador
- Pagamento via Pix cai na hora ao finalizar o turno
- Prestador tem toggle online/offline, muda pra "ocupado" ao aceitar
- Zonas são seleção manual por texto, sem geolocalização

## Testes
- Usar Jest + React Native Testing Library
- Testar Edge Functions com Deno test
- Cenários críticos: aceite simultâneo, saldo insuficiente, timeout
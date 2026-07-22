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
- `app/(auth)/login.tsx`, `cadastro-empresa.tsx`, `cadastro-prestador.tsx`
  — únicas telas existentes até agora, todas placeholders exceto o login.
  Ainda **não existe** grupo `(tabs)` nem rota `/` (raiz) — falta um
  redirect baseado em sessão/role no `_layout.tsx`
- `app/_layout.tsx` — root layout, envolve tudo com `AuthProvider`
- `lib/supabase.ts` — client do Supabase (sessão persistida via
  `expo-secure-store`)
- `lib/auth.tsx` — `AuthProvider` + hook `useAuth()`, expõe `user`, `role`
  (lido de `profiles`, não de `user_metadata` — motivo: RLS precisa de uma
  fonte que o usuário não edite sozinho), `signIn`, `signUp`, `signOut`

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
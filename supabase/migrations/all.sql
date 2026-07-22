-- Alô Garçom — schema completo (enums, tabelas, RLS e trigger de signup).
-- Gerado a partir dos arquivos individuais nesta pasta, na mesma ordem.
-- Rode manualmente no SQL Editor do Supabase. NÃO deixe este arquivo ser
-- lido pela Supabase CLI (supabase db push / migration up) — ele duplicaria
-- as migrations que já estão nos arquivos numerados 1 a 7.

begin;

-- ============================================================
-- 20260714120000_enums.sql
-- ============================================================
-- Enums do domínio do Alô Garçom.

create type public.user_role as enum ('empresa', 'prestador');

-- CLAUDE.md fala só em garçons/camareiras; ampliar aqui exige migration nova.
create type public.especialidade as enum ('garcom', 'camareira');

create type public.prestador_status as enum ('offline', 'online', 'ocupado');

-- aberto -> aceito -> em_andamento -> finalizado
--                  \-> cancelado (empresa cancela após aceite)
-- "reabre" (no-show do prestador) volta pra 'aberto', não é um status novo.
create type public.chamado_status as enum (
  'aberto',
  'aceito',
  'em_andamento',
  'finalizado',
  'cancelado'
);

create type public.transacao_tipo as enum (
  'hold',
  'pagamento',
  'estorno',
  'multa',
  'penalidade'
);

-- ============================================================
-- 20260714120100_profiles.sql
-- ============================================================
-- Função utilitária compartilhada por várias tabelas pra manter updated_at em dia.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null,
  nome text not null,
  telefone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'Dados comuns a empresas e prestadores. Uma linha por auth.users, criada automaticamente pelo trigger handle_new_user (ver migration 7).';

create trigger set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- ============================================================
-- 20260714120200_empresas_prestadores.sql
-- ============================================================
create table public.empresas (
  id uuid primary key references public.profiles (id) on delete cascade,
  razao_social text not null,
  nome_fantasia text,
  cnpj text not null unique check (cnpj ~ '^\d{14}$'),
  endereco text,
  zona text not null,
  saldo_creditos numeric(12, 2) not null default 0 check (saldo_creditos >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.empresas is
  'Restaurantes/hotéis que abrem chamados por profissionais extras.';
comment on column public.empresas.cnpj is 'Somente dígitos (14), sem pontuação.';
comment on column public.empresas.zona is 'Seleção manual por texto, sem geolocalização.';
comment on column public.empresas.saldo_creditos is
  'Crédito disponível pra abrir chamados. Parte fica em hold (ver transacoes) quando um chamado é aceito.';

create trigger set_updated_at
  before update on public.empresas
  for each row
  execute function public.set_updated_at();

create index empresas_zona_idx on public.empresas (zona);

create table public.prestadores (
  id uuid primary key references public.profiles (id) on delete cascade,
  especialidade public.especialidade not null,
  status public.prestador_status not null default 'offline',
  zonas text[] not null default '{}',
  chave_pix text,
  avaliacao_media numeric(3, 2) not null default 0 check (avaliacao_media between 0 and 5),
  total_avaliacoes integer not null default 0 check (total_avaliacoes >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.prestadores is
  'Garçons/camareiras disponíveis pra atender chamados.';
comment on column public.prestadores.zonas is
  'Zonas de atuação, seleção manual por texto — sem geolocalização.';
comment on column public.prestadores.status is
  'Toggle online/offline do prestador; muda pra ocupado ao aceitar um chamado.';
comment on column public.prestadores.chave_pix is
  'Usada pro pagamento instantâneo ao finalizar o turno.';

create trigger set_updated_at
  before update on public.prestadores
  for each row
  execute function public.set_updated_at();

create index prestadores_especialidade_status_idx on public.prestadores (especialidade, status);
create index prestadores_zonas_gin_idx on public.prestadores using gin (zonas);

-- ============================================================
-- 20260714120300_chamados.sql
-- ============================================================
create table public.chamados (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  prestador_id uuid references public.prestadores (id) on delete restrict,
  especialidade public.especialidade not null,
  zona text not null,
  horario timestamptz not null,
  valor numeric(10, 2) not null check (valor > 0),
  status public.chamado_status not null default 'aberto',
  aceito_em timestamptz,
  chegada_confirmada_em timestamptz,
  confirmacao_automatica boolean not null default false,
  finalizado_em timestamptz,
  cancelado_em timestamptz,
  reaberto_count integer not null default 0 check (reaberto_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Fora do status 'aberto' o chamado sempre tem um prestador vinculado.
  constraint chamados_prestador_required_check check (
    status = 'aberto' or prestador_id is not null
  )
);

comment on table public.chamados is
  'Pedido de reforço aberto por uma empresa. O horário é sempre próximo — a regra de "sem agendamento futuro" é validada na aplicação, não aqui.';
comment on column public.chamados.confirmacao_automatica is
  'true quando a chegada foi confirmada automaticamente após 10 min sem resposta da empresa.';
comment on column public.chamados.reaberto_count is
  'Quantas vezes o chamado voltou pra "aberto" por o prestador não aparecer em até 15 min.';

create trigger set_updated_at
  before update on public.chamados
  for each row
  execute function public.set_updated_at();

create index chamados_status_especialidade_idx on public.chamados (status, especialidade);
create index chamados_empresa_id_idx on public.chamados (empresa_id);
create index chamados_prestador_id_idx on public.chamados (prestador_id);

-- ============================================================
-- 20260714120400_transacoes_avaliacoes.sql
-- ============================================================
create table public.transacoes (
  id uuid primary key default gen_random_uuid(),
  chamado_id uuid not null references public.chamados (id) on delete restrict,
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  prestador_id uuid not null references public.prestadores (id) on delete restrict,
  tipo public.transacao_tipo not null,
  valor numeric(10, 2) not null check (valor >= 0),
  created_at timestamptz not null default now()
);

comment on table public.transacoes is
  'Movimentações financeiras de um chamado: hold ao aceitar, pagamento via Pix ao finalizar, estorno/multa em cancelamento pela empresa, penalidade em no-show do prestador. Escrita só via service role (Edge Functions) — não há policy de insert/update pra authenticated (ver migration 6).';

create index transacoes_chamado_id_idx on public.transacoes (chamado_id);
create index transacoes_empresa_id_idx on public.transacoes (empresa_id);
create index transacoes_prestador_id_idx on public.transacoes (prestador_id);

create table public.avaliacoes (
  id uuid primary key default gen_random_uuid(),
  chamado_id uuid not null unique references public.chamados (id) on delete restrict,
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  prestador_id uuid not null references public.prestadores (id) on delete restrict,
  nota smallint not null check (nota between 1 and 5),
  comentario text,
  created_at timestamptz not null default now()
);

comment on table public.avaliacoes is
  'Avaliação da empresa sobre o prestador ao final de um chamado. Uma por chamado, imutável.';

create index avaliacoes_prestador_id_idx on public.avaliacoes (prestador_id);

-- Mantém prestadores.avaliacao_media e total_avaliacoes coerentes a cada nova avaliação.
create or replace function public.atualizar_avaliacao_prestador()
returns trigger
language plpgsql
as $$
begin
  update public.prestadores
  set
    total_avaliacoes = total_avaliacoes + 1,
    avaliacao_media = (avaliacao_media * total_avaliacoes + new.nota) / (total_avaliacoes + 1)
  where id = new.prestador_id;
  return new;
end;
$$;

create trigger atualizar_avaliacao_prestador
  after insert on public.avaliacoes
  for each row
  execute function public.atualizar_avaliacao_prestador();

-- ============================================================
-- 20260714120500_rls_policies.sql
-- ============================================================
-- Grants de tabela: sem eles o PostgREST nega acesso mesmo que a RLS permita.
-- Sem acesso anônimo — tudo no app exige login.
grant usage on schema public to anon, authenticated;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.empresas to authenticated;
grant select, insert, update on public.prestadores to authenticated;
grant select, insert, update on public.chamados to authenticated;
grant select on public.transacoes to authenticated;
grant select, insert on public.avaliacoes to authenticated;

alter table public.profiles enable row level security;
alter table public.empresas enable row level security;
alter table public.prestadores enable row level security;
alter table public.chamados enable row level security;
alter table public.transacoes enable row level security;
alter table public.avaliacoes enable row level security;

-- profiles: cada um só vê/edita o próprio. Insert é feito só pelo trigger
-- handle_new_user (security definer, bypassa RLS) — não existe policy de insert.
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- empresas: perfil "público" pro app (prestador precisa ver nome/zona da
-- empresa que abriu o chamado). Escrita só do dono.
create policy "empresas_select_authenticated"
  on public.empresas for select
  to authenticated
  using (true);

create policy "empresas_insert_own"
  on public.empresas for insert
  to authenticated
  with check (auth.uid() = id);

create policy "empresas_update_own"
  on public.empresas for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- prestadores: mesma lógica de perfil público de leitura, escrita só do dono.
create policy "prestadores_select_authenticated"
  on public.prestadores for select
  to authenticated
  using (true);

create policy "prestadores_insert_own"
  on public.prestadores for insert
  to authenticated
  with check (auth.uid() = id);

create policy "prestadores_update_own"
  on public.prestadores for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- chamados
create policy "chamados_select_empresa_own"
  on public.chamados for select
  to authenticated
  using (empresa_id = auth.uid());

create policy "chamados_select_prestador_relevante"
  on public.chamados for select
  to authenticated
  using (
    prestador_id = auth.uid()
    or (
      status = 'aberto'
      and exists (
        select 1
        from public.prestadores p
        where p.id = auth.uid()
          and p.especialidade = chamados.especialidade
      )
    )
  );

create policy "chamados_insert_empresa_own"
  on public.chamados for insert
  to authenticated
  with check (empresa_id = auth.uid());

-- Empresa edita os próprios chamados (confirmar chegada, cancelar, finalizar).
create policy "chamados_update_empresa_own"
  on public.chamados for update
  to authenticated
  using (empresa_id = auth.uid())
  with check (empresa_id = auth.uid());

-- "Primeiro prestador a aceitar leva o chamado": a policy só autoriza update
-- em chamados ainda 'aberto' e sem prestador. A condição
-- "status = 'aberto' and prestador_id is null" tem que estar no WHERE da
-- query de aceite do app — o Postgres serializa updates concorrentes na
-- mesma linha, então só o primeiro commit vence e os demais afetam 0 linhas.
create policy "chamados_update_prestador_aceite"
  on public.chamados for update
  to authenticated
  using (
    status = 'aberto'
    and prestador_id is null
    and exists (
      select 1
      from public.prestadores p
      where p.id = auth.uid()
        and p.especialidade = chamados.especialidade
    )
  )
  with check (prestador_id = auth.uid());

-- transacoes: só leitura pra quem participa. Escrita fica com o service role
-- (Edge Functions), que bypassa RLS — não existe policy de insert/update.
create policy "transacoes_select_participantes"
  on public.transacoes for select
  to authenticated
  using (empresa_id = auth.uid() or prestador_id = auth.uid());

-- avaliacoes: leitura pública pro app (reputação do prestador), escrita só
-- da empresa dona do chamado já finalizado. Sem update/delete — é imutável.
create policy "avaliacoes_select_authenticated"
  on public.avaliacoes for select
  to authenticated
  using (true);

create policy "avaliacoes_insert_empresa_dono_finalizado"
  on public.avaliacoes for insert
  to authenticated
  with check (
    empresa_id = auth.uid()
    and exists (
      select 1
      from public.chamados c
      where c.id = chamado_id
        and c.empresa_id = auth.uid()
        and c.status = 'finalizado'
    )
  );

-- ============================================================
-- 20260714120600_trigger_handle_new_user.sql
-- ============================================================
-- Ao criar um usuário em auth.users, cria a linha correspondente em
-- public.profiles lendo o role de raw_user_meta_data (enviado pelo
-- signUp do app — ver lib/auth.tsx). Sem esse metadata a criação do
-- usuário falha, propositalmente: role é obrigatório e não tem default.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, role, nome)
  values (
    new.id,
    (new.raw_user_meta_data ->> 'role')::public.user_role,
    coalesce(new.raw_user_meta_data ->> 'nome', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

commit;

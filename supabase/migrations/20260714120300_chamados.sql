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

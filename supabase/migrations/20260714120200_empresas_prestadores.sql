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

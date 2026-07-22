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

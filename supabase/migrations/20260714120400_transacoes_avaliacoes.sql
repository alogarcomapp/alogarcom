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

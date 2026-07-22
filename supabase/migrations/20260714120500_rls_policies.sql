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

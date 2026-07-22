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

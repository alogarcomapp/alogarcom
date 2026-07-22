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

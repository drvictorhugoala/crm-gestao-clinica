-- Etapa 3: tabelas do NÚCLEO do CRM, na gaveta (schema) "crm".
-- Migração aditiva: só cria. Nenhuma tabela existente é alterada.
-- Acesso: só o servidor (papel service_role). RLS ligado em todas as tabelas,
-- sem políticas: para os papéis anon e authenticated, tudo é negado.

create schema if not exists crm;

revoke all on schema crm from public, anon, authenticated;
grant usage on schema crm to service_role;

-- Organização ---------------------------------------------------------------
create table crm.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  timezone text not null,
  created_at timestamptz not null default now()
);

-- Médicos (cadastro de quem atende; pode ou não ter acesso ao sistema)
create table crm.doctors (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references crm.organizations (id),
  name text not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (organization_id, name)
);

create table crm.staff_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references crm.organizations (id),
  auth_user_id uuid unique references auth.users (id) on delete set null,
  full_name text not null,
  email text not null,
  doctor_id uuid references crm.doctors (id),
  role text not null check (role in ('gestor', 'medico', 'recepcao')),
  status text not null default 'pendente'
    check (status in ('pendente', 'convidado', 'ativo', 'suspenso')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, email)
);
create index staff_members_doctor_id_idx on crm.staff_members (doctor_id);

create table crm.audit_events (
  id bigint generated always as identity primary key,
  organization_id uuid not null references crm.organizations (id),
  actor_id uuid references crm.staff_members (id),
  action text not null,
  target_type text,
  target_id text,
  outcome text not null,
  created_at timestamptz not null default now()
);
create index audit_events_org_created_idx on crm.audit_events (organization_id, created_at desc);
create index audit_events_actor_id_idx on crm.audit_events (actor_id);

create table crm.auth_rate_limits (
  key_hash text primary key,
  attempts integer not null default 0,
  window_start timestamptz not null default now()
);

-- Pacientes -----------------------------------------------------------------
-- Sem campo para CPF, endereço, queixa, diagnóstico ou exame (de propósito).
create table crm.patients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references crm.organizations (id),
  full_name text not null,
  phone_e164 text check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  email_key text,
  payer text,
  origin text,
  tags text[] not null default '{}',
  doctor_id uuid references crm.doctors (id),
  owner_id uuid references crm.staff_members (id),
  consent_whatsapp_at timestamptz,
  opt_out_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index patients_org_phone_idx on crm.patients (organization_id, phone_e164) where deleted_at is null;
create index patients_org_email_idx on crm.patients (organization_id, email_key) where deleted_at is null;
create index patients_org_created_idx on crm.patients (organization_id, created_at);
create index patients_doctor_id_idx on crm.patients (doctor_id);
create index patients_owner_id_idx on crm.patients (owner_id);

create table crm.patient_sources (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references crm.organizations (id),
  patient_id uuid not null references crm.patients (id),
  source text not null,
  external_id text not null,
  created_at timestamptz not null default now(),
  unique (organization_id, source, external_id)
);
create index patient_sources_patient_id_idx on crm.patient_sources (patient_id);

create table crm.patient_merges (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references crm.organizations (id),
  survivor_id uuid not null references crm.patients (id),
  absorbed_id uuid not null references crm.patients (id),
  reason text not null,
  snapshot jsonb not null,
  created_at timestamptz not null default now(),
  reverted_at timestamptz
);
create index patient_merges_survivor_id_idx on crm.patient_merges (survivor_id);
create index patient_merges_absorbed_id_idx on crm.patient_merges (absorbed_id);

create table crm.identity_reviews (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references crm.organizations (id),
  patient_a uuid not null references crm.patients (id),
  patient_b uuid not null references crm.patients (id),
  reason text not null,
  status text not null default 'pendente'
    check (status in ('pendente', 'unir', 'manter_separado')),
  created_at timestamptz not null default now()
);
create index identity_reviews_patient_a_idx on crm.identity_reviews (patient_a);
create index identity_reviews_patient_b_idx on crm.identity_reviews (patient_b);

create table crm.timeline_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references crm.organizations (id),
  patient_id uuid not null references crm.patients (id),
  kind text not null,
  summary text not null,
  actor_id uuid references crm.staff_members (id),
  created_at timestamptz not null default now()
);
create index timeline_events_patient_created_idx on crm.timeline_events (patient_id, created_at desc);
create index timeline_events_actor_id_idx on crm.timeline_events (actor_id);

-- Funil ---------------------------------------------------------------------
create table crm.funnel_stages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references crm.organizations (id),
  name text not null,
  position integer not null,
  sla_hours integer check (sla_hours is null or sla_hours > 0),
  is_won boolean not null default false,
  is_lost boolean not null default false,
  created_at timestamptz not null default now(),
  unique (organization_id, name)
);

create table crm.funnel_cards (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references crm.organizations (id),
  patient_id uuid not null references crm.patients (id),
  stage_id uuid not null references crm.funnel_stages (id),
  doctor_id uuid references crm.doctors (id),
  owner_id uuid references crm.staff_members (id),
  source text,
  next_action text,
  next_action_at timestamptz,
  lost_reason text,
  stage_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index funnel_cards_org_stage_idx on crm.funnel_cards (organization_id, stage_id, stage_updated_at);
create index funnel_cards_stage_id_idx on crm.funnel_cards (stage_id);
create index funnel_cards_patient_id_idx on crm.funnel_cards (patient_id);
create index funnel_cards_doctor_id_idx on crm.funnel_cards (doctor_id);
create index funnel_cards_owner_id_idx on crm.funnel_cards (owner_id);

-- Agenda --------------------------------------------------------------------
create table crm.rooms (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references crm.organizations (id),
  name text not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (organization_id, name)
);

create table crm.appointments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references crm.organizations (id),
  patient_id uuid not null references crm.patients (id),
  doctor_id uuid not null references crm.doctors (id),
  room_id uuid references crm.rooms (id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  kind text not null,
  status text not null default 'agendada'
    check (status in ('agendada', 'confirmada', 'em_atendimento', 'realizada', 'cancelada', 'faltou')),
  request_key text,
  external_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (ends_at > starts_at),
  unique (organization_id, request_key)
);
create index appointments_org_starts_idx on crm.appointments (organization_id, starts_at);
create index appointments_doctor_starts_idx on crm.appointments (doctor_id, starts_at);
create index appointments_room_id_idx on crm.appointments (room_id);
create index appointments_patient_id_idx on crm.appointments (patient_id);

-- Tarefas e agendador -------------------------------------------------------
create table crm.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references crm.organizations (id),
  patient_id uuid references crm.patients (id),
  title text not null,
  owner_id uuid not null references crm.staff_members (id),
  due_at timestamptz not null,
  done_at timestamptz,
  origin text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index tasks_owner_due_idx on crm.tasks (owner_id, due_at) where done_at is null and deleted_at is null;
create index tasks_org_due_idx on crm.tasks (organization_id, due_at);
create index tasks_patient_id_idx on crm.tasks (patient_id);

create table crm.scheduled_jobs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references crm.organizations (id),
  kind text not null,
  payload jsonb not null default '{}',
  status text not null default 'pendente'
    check (status in ('pendente', 'reservado', 'concluido', 'erro')),
  due_at timestamptz not null,
  lease_until timestamptz,
  attempt_count integer not null default 0,
  dedupe_key text not null unique,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index scheduled_jobs_status_due_idx on crm.scheduled_jobs (status, due_at);
create index scheduled_jobs_organization_id_idx on crm.scheduled_jobs (organization_id);

create table crm.webhook_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references crm.organizations (id),
  source text not null,
  external_key text not null,
  payload jsonb not null,
  processed boolean not null default false,
  error text,
  created_at timestamptz not null default now(),
  unique (organization_id, source, external_key)
);
create index webhook_events_processed_idx on crm.webhook_events (processed, created_at);

-- Proteção ------------------------------------------------------------------
-- RLS em todas as tabelas, sem políticas: anon e authenticated não veem nada.
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'crm' loop
    execute format('alter table crm.%I enable row level security', t.tablename);
  end loop;
end $$;

-- Só o servidor (service_role) acessa as tabelas.
revoke all on all tables in schema crm from public, anon, authenticated;
revoke all on all sequences in schema crm from public, anon, authenticated;
grant all on all tables in schema crm to service_role;
grant all on all sequences in schema crm to service_role;
alter default privileges in schema crm revoke all on tables from public, anon, authenticated;
alter default privileges in schema crm revoke all on sequences from public, anon, authenticated;
alter default privileges in schema crm revoke all on functions from public, anon, authenticated;
alter default privileges in schema crm grant all on tables to service_role;
alter default privileges in schema crm grant all on sequences to service_role;

-- Etapa 5: ficha única do paciente.
-- Migração aditiva: só cria colunas, índice e funções. Nada é apagado.
-- Afeta: crm.patients (2 colunas novas, vazias) e crm.organizations
-- (2 colunas novas, com valor padrão). Nenhum dado existente muda.

-- Ficha absorvida numa junção: continua guardada, mas some das listas.
alter table crm.patients add column if not exists absorbed_at timestamptz;
alter table crm.patients add column if not exists merged_into_id uuid references crm.patients (id);
create index if not exists patients_merged_into_id_idx on crm.patients (merged_into_id);

-- Configuração da clínica para a regra de identidade.
alter table crm.organizations add column if not exists identity_mode text not null default 'simular'
  check (identity_mode in ('simular', 'aplicar', 'desligada'));
-- DDD usado quando o número chega sem DDD (decisão do Victor: 61, editável).
alter table crm.organizations add column if not exists default_area_code text not null default '61'
  check (default_area_code ~ '^[1-9][1-9]$');

-- Junção: move tudo da ficha absorvida para a sobrevivente, numa só
-- transação, e guarda o retrato que o "Desfazer" usa.
create or replace function crm.unir_fichas(
  p_org uuid, p_sobrevivente uuid, p_absorvida uuid, p_motivo text, p_autor uuid
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  s crm.patients;
  a crm.patients;
  v_antes jsonb;
  v_depois jsonb;
  v_snapshot jsonb;
  v_id uuid;
begin
  select * into s from crm.patients
   where id = p_sobrevivente and organization_id = p_org and deleted_at is null and absorbed_at is null
   for update;
  select * into a from crm.patients
   where id = p_absorvida and organization_id = p_org and deleted_at is null and absorbed_at is null
   for update;
  if s.id is null or a.id is null or s.id = a.id then
    raise exception 'fichas_invalidas';
  end if;

  v_antes := jsonb_build_object(
    'phone_e164', s.phone_e164, 'email_key', s.email_key, 'doctor_id', s.doctor_id,
    'owner_id', s.owner_id, 'consent_whatsapp_at', s.consent_whatsapp_at,
    'opt_out_at', s.opt_out_at, 'tags', to_jsonb(s.tags));

  v_snapshot := jsonb_build_object(
    'eventos', coalesce((select jsonb_agg(id) from crm.timeline_events where patient_id = a.id), '[]'::jsonb),
    'cards', coalesce((select jsonb_agg(id) from crm.funnel_cards where patient_id = a.id), '[]'::jsonb),
    'consultas', coalesce((select jsonb_agg(id) from crm.appointments where patient_id = a.id), '[]'::jsonb),
    'tarefas', coalesce((select jsonb_agg(id) from crm.tasks where patient_id = a.id), '[]'::jsonb),
    'origens', coalesce((select jsonb_agg(id) from crm.patient_sources where patient_id = a.id), '[]'::jsonb));

  update crm.timeline_events set patient_id = s.id where patient_id = a.id;
  update crm.funnel_cards set patient_id = s.id, updated_at = now() where patient_id = a.id;
  update crm.appointments set patient_id = s.id, updated_at = now() where patient_id = a.id;
  update crm.tasks set patient_id = s.id, updated_at = now() where patient_id = a.id;
  update crm.patient_sources set patient_id = s.id where patient_id = a.id;

  -- A sobrevivente só ganha o que não tinha. Descadastro vale se qualquer uma pediu.
  update crm.patients set
    phone_e164 = coalesce(s.phone_e164, a.phone_e164),
    email_key = coalesce(s.email_key, a.email_key),
    doctor_id = coalesce(s.doctor_id, a.doctor_id),
    owner_id = coalesce(s.owner_id, a.owner_id),
    consent_whatsapp_at = coalesce(s.consent_whatsapp_at, a.consent_whatsapp_at),
    opt_out_at = coalesce(s.opt_out_at, a.opt_out_at),
    tags = array(select distinct t from unnest(s.tags || a.tags) as t order by t),
    updated_at = now()
  where id = s.id
  returning jsonb_build_object(
    'phone_e164', phone_e164, 'email_key', email_key, 'doctor_id', doctor_id,
    'owner_id', owner_id, 'consent_whatsapp_at', consent_whatsapp_at,
    'opt_out_at', opt_out_at, 'tags', to_jsonb(tags))
  into v_depois;

  update crm.patients set absorbed_at = now(), merged_into_id = s.id, updated_at = now() where id = a.id;

  insert into crm.patient_merges (organization_id, survivor_id, absorbed_id, reason, snapshot)
  values (p_org, s.id, a.id, p_motivo, v_snapshot || jsonb_build_object('antes', v_antes, 'depois', v_depois))
  returning id into v_id;

  insert into crm.timeline_events (organization_id, patient_id, kind, summary, actor_id)
  values (p_org, s.id, 'juncao', 'Ficha duplicada unida a esta.', p_autor);

  return v_id;
end;
$$;

-- Desfazer: devolve à ficha absorvida o que era dela e marca o par como
-- "manter separado", para a regra não juntar as duas de novo.
create or replace function crm.desfazer_juncao(p_org uuid, p_juncao uuid, p_autor uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  m crm.patient_merges;
  s crm.patients;
  v_antes jsonb;
  v_depois jsonb;
begin
  select * into m from crm.patient_merges
   where id = p_juncao and organization_id = p_org and reverted_at is null
   for update;
  if m.id is null then
    raise exception 'juncao_invalida';
  end if;

  select * into s from crm.patients where id = m.survivor_id for update;
  if s.absorbed_at is not null then
    -- A sobrevivente foi unida depois a outra ficha: desfaça aquela primeiro.
    raise exception 'desfazer_a_mais_recente_primeiro';
  end if;

  update crm.timeline_events set patient_id = m.absorbed_id
   where patient_id = m.survivor_id
     and id in (select (jsonb_array_elements_text(m.snapshot -> 'eventos'))::uuid);
  update crm.funnel_cards set patient_id = m.absorbed_id, updated_at = now()
   where patient_id = m.survivor_id
     and id in (select (jsonb_array_elements_text(m.snapshot -> 'cards'))::uuid);
  update crm.appointments set patient_id = m.absorbed_id, updated_at = now()
   where patient_id = m.survivor_id
     and id in (select (jsonb_array_elements_text(m.snapshot -> 'consultas'))::uuid);
  update crm.tasks set patient_id = m.absorbed_id, updated_at = now()
   where patient_id = m.survivor_id
     and id in (select (jsonb_array_elements_text(m.snapshot -> 'tarefas'))::uuid);
  update crm.patient_sources set patient_id = m.absorbed_id
   where patient_id = m.survivor_id
     and id in (select (jsonb_array_elements_text(m.snapshot -> 'origens'))::uuid);

  -- Campos da sobrevivente: volta ao valor de antes só o que a junção
  -- preencheu e ninguém mudou depois.
  v_antes := m.snapshot -> 'antes';
  v_depois := m.snapshot -> 'depois';
  update crm.patients p set
    phone_e164 = case when p.phone_e164 is not distinct from (v_depois ->> 'phone_e164')
                      then v_antes ->> 'phone_e164' else p.phone_e164 end,
    email_key = case when p.email_key is not distinct from (v_depois ->> 'email_key')
                     then v_antes ->> 'email_key' else p.email_key end,
    doctor_id = case when p.doctor_id is not distinct from (v_depois ->> 'doctor_id')::uuid
                     then (v_antes ->> 'doctor_id')::uuid else p.doctor_id end,
    owner_id = case when p.owner_id is not distinct from (v_depois ->> 'owner_id')::uuid
                    then (v_antes ->> 'owner_id')::uuid else p.owner_id end,
    consent_whatsapp_at = case when p.consent_whatsapp_at is not distinct from (v_depois ->> 'consent_whatsapp_at')::timestamptz
                               then (v_antes ->> 'consent_whatsapp_at')::timestamptz else p.consent_whatsapp_at end,
    opt_out_at = case when p.opt_out_at is not distinct from (v_depois ->> 'opt_out_at')::timestamptz
                      then (v_antes ->> 'opt_out_at')::timestamptz else p.opt_out_at end,
    tags = case when to_jsonb(p.tags) = (v_depois -> 'tags')
                then array(select jsonb_array_elements_text(v_antes -> 'tags')) else p.tags end,
    updated_at = now()
  where p.id = m.survivor_id;

  update crm.patients set absorbed_at = null, merged_into_id = null, updated_at = now()
   where id = m.absorbed_id;

  update crm.patient_merges set reverted_at = now() where id = m.id;

  insert into crm.identity_reviews (organization_id, patient_a, patient_b, reason, status)
  values (p_org, m.survivor_id, m.absorbed_id, 'junção desfeita', 'manter_separado');

  insert into crm.timeline_events (organization_id, patient_id, kind, summary, actor_id)
  values (p_org, m.survivor_id, 'juncao', 'Junção desfeita: as duas fichas voltaram a ser separadas.', p_autor),
         (p_org, m.absorbed_id, 'juncao', 'Junção desfeita: esta ficha voltou a ser separada.', p_autor);
end;
$$;

-- Só o servidor chama as funções.
revoke all on function crm.unir_fichas(uuid, uuid, uuid, text, uuid) from public, anon, authenticated;
revoke all on function crm.desfazer_juncao(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function crm.unir_fichas(uuid, uuid, uuid, text, uuid) to service_role;
grant execute on function crm.desfazer_juncao(uuid, uuid, uuid) to service_role;

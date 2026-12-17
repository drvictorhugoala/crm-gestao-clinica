-- Dados iniciais do CRM (Etapa 3). Pode rodar quantas vezes quiser: usa upsert
-- pelas chaves naturais, então nada duplica.
-- Organização FICTÍCIA para o banco de teste. Os prazos do funil são
-- fictícios até a clínica definir os reais.

insert into crm.organizations (slug, name, timezone)
values ('clinica-aurora-ficticia', 'Clínica Aurora (fictícia)', 'America/Sao_Paulo')
on conflict (slug) do update set name = excluded.name, timezone = excluded.timezone;

insert into crm.funnel_stages (organization_id, name, position, sla_hours, is_won, is_lost)
select o.id, e.name, e.position, e.sla_hours, e.is_won, e.is_lost
from crm.organizations o
cross join (values
  ('Primeiro contato', 1, 24, false, false),
  ('Em conversa', 2, 48, false, false),
  ('Consulta agendada', 3, null::integer, false, false),
  ('Compareceu', 4, 168, false, false),
  ('Retorno marcado', 5, null::integer, true, false),
  ('Perdido', 6, null::integer, false, true)
) as e(name, position, sla_hours, is_won, is_lost)
where o.slug = 'clinica-aurora-ficticia'
on conflict (organization_id, name) do update
  set position = excluded.position, sla_hours = excluded.sla_hours,
      is_won = excluded.is_won, is_lost = excluded.is_lost;

insert into crm.rooms (organization_id, name)
select o.id, s.name
from crm.organizations o
cross join (values ('Sala 1'), ('Sala 2')) as s(name)
where o.slug = 'clinica-aurora-ficticia'
on conflict (organization_id, name) do nothing;

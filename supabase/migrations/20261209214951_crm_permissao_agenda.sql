-- Etapa 4 (correção): devolve ao servidor (service_role) a permissão na tabela
-- da agenda, que ficou sem ela no banco. Só concede acesso; não cria, altera
-- nem apaga dados. Os perfis anon e authenticated continuam sem acesso.
grant select, insert, update, delete, truncate, references, trigger on table crm.appointments to service_role;

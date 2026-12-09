# Cargas de dados do banco de TESTE

Rodar no SQL Editor do Supabase, nesta ordem. As duas podem ser repetidas:
nada duplica e nada é apagado.

1. `01_dados_iniciais.sql`: a clínica fictícia, as 6 etapas do funil e as 2 salas.
2. `02_demo_ficticio.sql`: equipe, pacientes, consultas e tarefas fictícias,
   com datas em torno do dia em que roda. Gerado por `npm run seed:demo:gerar`;
   não edite à mão.

Nunca rode a carga 02 no banco de produção.

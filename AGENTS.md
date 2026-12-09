# AGENTS.md: regras do projeto CRM e gestão da clínica

Este arquivo vale em toda sessão de trabalho neste repositório. Leia inteiro antes de começar.

Documento de referência do projeto: "guia-base-crm-gestao-clinica.md" (guia base, 14 etapas). Siga as etapas na ordem, uma por sessão, e só avance com o checklist da etapa conferido pelo médico responsável.

## Regras deste projeto

Bloco copiado do guia (Parte 4, "Regras do projeto para a IA que constrói"), sem resumo. Não edite este bloco sem pedido explícito.

```text
REGRAS DESTE PROJETO: CRM de gestão de clínica

1. Dados nunca se perdem.
- Mudança no banco só por migração aditiva: criar tabela, coluna ou índice. Nunca
  apagar tabela ou coluna, recriar o banco ou rodar comando que limpa dados.
- Nada de apagar ficha, card, consulta ou tarefa. Use exclusão lógica (deleted_at).
- Antes de mudar a estrutura, diga quais tabelas e quantos registros serão
  afetados e espere o OK.
- Atualização usa lista explícita de campos. Nunca grave o objeto inteiro que
  veio do navegador.

2. Permissão se decide no servidor.
- O navegador só recebe o que o perfil pode ver. Esconder botão não é segurança.
- Toda leitura passa pela função de recorte por perfil. Toda tabela tem RLS.
- O perfil vem de staff_members, nunca de dado que o usuário consegue editar.
- Na dúvida, negue o acesso e registre na auditoria.

3. Dinheiro.
- Valores em centavos, números inteiros. Nenhum número é calculado por IA.
- Caixa da clínica (Livro 1) e produção dos médicos (Livro 2) nunca se somam.
  O teste automático dessa regra nunca pode ser removido.

4. Identidade do paciente.
- Telefone no formato internacional. Uma única função gera as variantes com e
  sem o nono dígito, e todo o sistema usa essa função.
- Fichas só se unem por e-mail igual ou telefone igual. Nome nunca une.

5. Entradas automáticas.
- Todo webhook grava o conteúdo recebido antes de processar, tem chave única por
  evento e pode ser repetido sem duplicar.
- Evento desconhecido fica guardado com erro visível. Nunca some em silêncio.

6. Tarefas agendadas.
- Ficam na tabela scheduled_jobs do banco. Nada de fila em memória nem de
  serviço externo de fila.
- Nenhum envio automático a paciente entre 21h e 7h.

7. Privacidade.
- Sem conteúdo de prontuário, CPF ou documento de paciente.
- Log sem nome, telefone, e-mail ou texto de mensagem. Só indicadores, como
  "tinha telefone: sim".
- Chaves ficam nas variáveis de ambiente. Nunca no código nem na conversa.

8. Jeito de trabalhar.
- Regra de negócio em função pura na pasta domain, com teste.
- Antes de usar um recurso do framework, leia a documentação da versão instalada.
```

## Combinados de trabalho com o responsável pelo projeto

- Antes de escrever código ou mudar configuração, mostrar o plano e esperar o OK.
- Nunca pedir nem gravar senha, chave de acesso ou dado de paciente na conversa. Dizer em que arquivo ou painel cada chave deve ser colada.
- Nos testes, usar só dados fictícios. Nenhum dado real de paciente antes da Etapa 14.
- Quando faltar informação, perguntar. Não inventar preço, regra, horário nem norma.
- Explicar o que foi feito em linguagem simples, em português.
- Ao fim de cada sessão, resumir o que ficou pronto, o que falta e o próximo passo.

## Skills do projeto

As três skills ficam em `.claude/skills/` (uma pasta por skill, com o arquivo `SKILL.md`):

- `migracao-segura`: ao criar ou alterar tabela, coluna ou índice.
- `conferir-antes-de-publicar`: antes de qualquer publicação em produção.
- `importar-pacientes`: ao trazer a lista exportada do prontuário ou de planilha.

## Organização do código

```text
src/app/             telas e rotas
src/domain/          regras de negócio em funções puras, com testes
src/data/            interface do repositório: versão fictícia e versão real
src/server/          recorte por perfil, auditoria, webhooks, agendador
src/ai/              instruções dos agentes e chamadas à API de IA
supabase/migrations/ mudanças do banco, sempre aditivas
```

## Identidade visual

As telas seguem o Manual de Identidade Visual do Dr. Victor (v1.0). As cores e fontes estão em `src/app/globals.css` (prefixo `marca-`) e o ícone em `public/marca/`. Regras que valem aqui: azul sustenta e dourado marca; dourado sobre fundo claro só em formas (réguas, filetes), nunca em texto; texto secundário sobre claro em azul médio, nunca no cinza; títulos em Poppins e textos em Inter; foco visível de 3 px em dourado claro.

## Comandos

- `npm run dev`: abre o sistema em http://localhost:3000
- `npm test`: roda os testes uma vez
- `npm run lint`: confere o estilo do código
- `npm run typecheck`: confere os tipos do TypeScript
- `npm run build`: monta a versão de produção

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

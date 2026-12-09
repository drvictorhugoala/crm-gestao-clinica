# CRM e gestão da clínica

Sistema web de relacionamento e gestão da clínica: ficha única por paciente, funil, agenda, tarefas, indicadores e auditoria. **Não é prontuário eletrônico.**

Feito com Next.js (TypeScript e Tailwind), seguindo o guia base do projeto, uma etapa por vez. As regras de trabalho estão em [AGENTS.md](AGENTS.md).

## Como abrir no computador

1. Instale o Node.js (versão 22 ou mais nova).
2. Nesta pasta, rode `npm install` uma vez.
3. Rode `npm run dev` e abra http://localhost:3000.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Abre o sistema no endereço local |
| `npm test` | Roda os testes |
| `npm run typecheck` | Confere os tipos do código |
| `npm run lint` | Confere o estilo do código |
| `npm run build` | Monta a versão de produção |

## Chaves e senhas

Os nomes das variáveis estão em `.env.example`. Os valores vão em um arquivo `.env`, que nunca entra no git, e nunca na conversa com a IA.

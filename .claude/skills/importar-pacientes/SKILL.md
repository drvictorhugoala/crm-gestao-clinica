---
name: importar-pacientes
description: Use ao trazer a lista de pacientes exportada do prontuário ou de planilha.
---

# importar-pacientes

Skill copiada do guia base do projeto (Parte 4, "Skills para a sua IA criar"), sem resumo.

```text
Nome: importar-pacientes
Quando usar: ao trazer a lista exportada do prontuário ou de planilha.
Passos:
1. Ler o arquivo da pasta local. Nunca pedir o conteúdo colado na conversa.
2. Mostrar só os nomes das colunas e a contagem de linhas. Pedir o de-para.
3. Importar apenas nome, telefone, e-mail, forma de atendimento e médico.
   Ignorar CPF, endereço e qualquer coluna clínica.
4. Normalizar telefone e e-mail com as funções do projeto.
5. Simular: quantas fichas novas, atualizadas e em revisão. Esperar o OK.
6. Importar em lotes, com origem "Importação", e entregar o relatório final.
```

---
name: migracao-segura
description: Use ao criar ou alterar tabela, coluna ou índice do banco.
---

# migracao-segura

Skill copiada do guia base do projeto (Parte 4, "Skills para a sua IA criar"), sem resumo.

```text
Nome: migracao-segura
Quando usar: ao criar ou alterar tabela, coluna ou índice.
Passos:
1. Descrever em linguagem simples o que muda e por quê.
2. Listar as tabelas afetadas e contar os registros de cada uma.
3. Escrever a migração só com operações aditivas. Se o pedido exigir apagar ou
   trocar o tipo de uma coluna, parar e propor duas fases: criar a nova, copiar
   os dados e manter a antiga.
4. Aplicar no banco de teste e rodar os testes.
5. Mostrar o resultado e esperar o OK antes de aplicar em produção.
```

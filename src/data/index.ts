import "server-only";
import { escolherFonte } from "./fonte";
import type { RepositorioCrm } from "./repositorio";
import { criarRepositorioSupabase } from "./repositorio-supabase";
import { repositorioFicticio } from "./repositorio-ficticio";

let doBanco: { chave: string; repo: RepositorioCrm } | null = null;

/**
 * Repositório em uso. Com as variáveis do banco preenchidas no .env, lê o
 * Supabase; sem elas, usa os dados fictícios da Etapa 2.
 */
function repositorioAtual(): RepositorioCrm {
  const fonte = escolherFonte(process.env);
  if (fonte.tipo === "ficticio") return repositorioFicticio;
  const chave = `${fonte.url}|${fonte.organizacao}`;
  if (doBanco?.chave !== chave) {
    doBanco = { chave, repo: criarRepositorioSupabase(fonte) };
  }
  return doBanco.repo;
}

export const repositorio: RepositorioCrm = {
  carregarDados: (agora) => repositorioAtual().carregarDados(agora),
};
export type { RepositorioCrm };

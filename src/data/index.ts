import "server-only";
import type { Configuracao } from "@/server/config";
import type { RepositorioCrm } from "./repositorio";
import { criarRepositorioSupabase } from "./repositorio-supabase";

let doBanco: { chave: string; repo: RepositorioCrm } | null = null;

/**
 * Repositório do banco. Desde a Etapa 4, o sistema só lê o banco: sem
 * configuração completa, ninguém entra (os dados fictícios ficam só nos testes).
 */
export function repositorioDoBanco(config: Configuracao): RepositorioCrm {
  const chave = `${config.url}|${config.organizacao}`;
  if (doBanco?.chave !== chave) {
    doBanco = { chave, repo: criarRepositorioSupabase(config) };
  }
  return doBanco.repo;
}
export type { RepositorioCrm };

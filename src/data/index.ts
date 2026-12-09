import type { RepositorioCrm } from "./repositorio";
import { repositorioFicticio } from "./repositorio-ficticio";

/** Repositório em uso. Na Etapa 3 passa a ser o do banco. */
export const repositorio: RepositorioCrm = repositorioFicticio;
export type { RepositorioCrm };

import { gerarDadosFicticios } from "./ficticio";
import type { RepositorioCrm } from "./repositorio";

export const repositorioFicticio: RepositorioCrm = {
  async carregarDados(agora) {
    return gerarDadosFicticios(agora);
  },
};

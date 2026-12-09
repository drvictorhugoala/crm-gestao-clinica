import type { DadosCrm } from "@/domain/recorte";

/**
 * Interface do repositório. As telas só conhecem esta interface.
 * Etapa 2: implementação fictícia. Etapa 3: implementação real (banco),
 * com a mesma interface, sem mudar as telas.
 */
export interface RepositorioCrm {
  /** Carrega os dados da organização. O recorte por perfil vem depois, no servidor. */
  carregarDados(agora: Date): Promise<DadosCrm>;
}

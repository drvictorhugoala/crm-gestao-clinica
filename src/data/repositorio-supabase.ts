import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { DadosCrm } from "@/domain/recorte";
import {
  COLUNAS,
  COLUNAS_ORGANIZACAO,
  paraOrganizacao,
  paraCard,
  paraConsulta,
  paraEtapa,
  paraEvento,
  paraMedico,
  paraMembro,
  paraPaciente,
  paraTarefa,
} from "./linhas";
import type { RepositorioCrm } from "./repositorio";

type Tabela = keyof typeof COLUNAS;
type Linha = Record<string, unknown>;

/** O banco entrega no máximo 1000 linhas por vez; buscamos em páginas. */
const PAGINA = 1000;
/** Trava de segurança: nunca mais de 200 páginas (200 mil linhas) por tabela. */
const MAX_PAGINAS = 200;

/**
 * Repositório real: lê o banco (gaveta "crm") com a chave secreta, só no
 * servidor. As telas continuam recebendo apenas o que passa pelo recorte por
 * perfil (src/domain/recorte.ts), aplicado em src/server/contexto.ts.
 */
export function criarRepositorioSupabase(config: {
  url: string;
  chaveSecreta: string;
  organizacao: string;
  /** Só para os testes: substitui o acesso à internet por um banco de mentira. */
  fetch?: typeof fetch;
}): RepositorioCrm {
  const banco = createClient(config.url, config.chaveSecreta, {
    db: { schema: "crm" },
    global: config.fetch ? { fetch: config.fetch } : undefined,
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  async function todas(tabela: Tabela, orgId: string, semExcluidos: boolean): Promise<Linha[]> {
    const linhas: Linha[] = [];
    for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
      const inicio = pagina * PAGINA;
      let consulta = banco.from(tabela).select(COLUNAS[tabela]).eq("organization_id", orgId);
      if (semExcluidos) consulta = consulta.is("deleted_at", null);
      const { data, error } = await consulta.order("id").range(inicio, inicio + PAGINA - 1);
      if (error) {
        // Sem dado de paciente na mensagem: só a tabela e o código do erro.
        throw new Error(`Falha ao ler ${tabela} (código ${error.code ?? "desconhecido"}).`);
      }
      linhas.push(...((data ?? []) as unknown as Linha[]));
      if (!data || data.length < PAGINA) return linhas;
    }
    throw new Error(`Leitura de ${tabela} passou do limite de segurança.`);
  }

  return {
    async carregarDados(): Promise<DadosCrm> {
      const { data: org, error } = await banco
        .from("organizations")
        .select(COLUNAS_ORGANIZACAO)
        .eq("slug", config.organizacao)
        .maybeSingle();
      if (error) throw new Error(`Falha ao ler a organização (código ${error.code ?? "desconhecido"}).`);
      if (!org) throw new Error("Organização não encontrada. Confira CRM_ORGANIZACAO_SLUG no .env.");

      const [medicos, equipe, salas, pacientes, eventos, etapas, cards, consultas, tarefas] =
        await Promise.all([
          todas("doctors", org.id, true),
          todas("staff_members", org.id, false),
          todas("rooms", org.id, true),
          todas("patients", org.id, true),
          todas("timeline_events", org.id, false),
          todas("funnel_stages", org.id, false),
          todas("funnel_cards", org.id, true),
          todas("appointments", org.id, true),
          todas("tasks", org.id, true),
        ]);

      return {
        organizacao: paraOrganizacao(org as unknown as Linha),
        equipe: equipe.map(paraMembro),
        medicos: medicos.map(paraMedico),
        salas: salas.map((l) => ({ id: String(l.id), name: String(l.name) })),
        pacientes: pacientes.map(paraPaciente),
        eventos: eventos.map(paraEvento),
        etapas: etapas.map(paraEtapa).sort((a, b) => a.position - b.position),
        cards: cards.map(paraCard),
        consultas: consultas.map(paraConsulta),
        tarefas: tarefas.map(paraTarefa),
      };
    },
  };
}

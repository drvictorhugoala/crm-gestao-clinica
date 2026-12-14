import type {
  CardFunil,
  Consulta,
  EtapaFunil,
  EventoLinhaDoTempo,
  Medico,
  MembroEquipe,
  Organizacao,
  Paciente,
  Perfil,
  Sala,
  Tarefa,
} from "./tipos";

/** Tudo o que as telas podem receber. */
export interface DadosCrm {
  organizacao: Organizacao;
  equipe: MembroEquipe[];
  medicos: Medico[];
  salas: Sala[];
  pacientes: Paciente[];
  eventos: EventoLinhaDoTempo[];
  etapas: EtapaFunil[];
  cards: CardFunil[];
  consultas: Consulta[];
  tarefas: Tarefa[];
}

/** Nome de uma pessoa da equipe, sem e-mail nem situação. */
export interface PessoaResumo {
  id: string;
  full_name: string;
}

/** O que sai do recorte: a equipe completa só vai para o gestor. */
export interface DadosRecortados extends Omit<DadosCrm, "equipe"> {
  equipe: MembroEquipe[];
  pessoas: PessoaResumo[];
}

export type Area =
  | "visao-do-dia"
  | "agenda"
  | "pacientes"
  | "duplicadas"
  | "funil"
  | "tarefas"
  | "equipe"
  | "auditoria"
  | "financeiro"
  | "contratos";

const AREAS_SO_GESTOR: Area[] = ["equipe", "auditoria", "financeiro", "contratos"];
/** Fichas duplicadas e fila de revisão: trabalho da recepção, com o gestor. */
const AREAS_SEM_MEDICO: Area[] = ["duplicadas"];

/** Quem pode abrir cada área. Na dúvida, nega. */
export function podeAcessar(perfil: Perfil | null | undefined, area: Area): boolean {
  if (perfil !== "gestor" && perfil !== "medico" && perfil !== "recepcao") {
    return false;
  }
  if (AREAS_SO_GESTOR.includes(area)) return perfil === "gestor";
  if (AREAS_SEM_MEDICO.includes(area)) return perfil !== "medico";
  return true;
}

/**
 * Quem pode ver e mexer numa ficha: gestor e recepção, todas; médico, só as
 * suas. Mesma regra do recorte, para as ações que não carregam tudo.
 */
export function podeVerPaciente(
  membro: MembroEquipe | null | undefined,
  paciente: Pick<Paciente, "organization_id" | "doctor_id" | "deleted_at" | "absorbed_at">,
): boolean {
  if (!membro || membro.status !== "ativo") return false;
  if (membro.organization_id !== paciente.organization_id) return false;
  if (paciente.deleted_at !== null || paciente.absorbed_at !== null) return false;
  if (membro.role === "gestor" || membro.role === "recepcao") return true;
  if (membro.role === "medico") return membro.doctor_id !== null && paciente.doctor_id === membro.doctor_id;
  return false;
}

function vazio(dados: DadosCrm): DadosRecortados {
  return {
    organizacao: dados.organizacao,
    equipe: [],
    pessoas: [],
    medicos: [],
    salas: [],
    pacientes: [],
    eventos: [],
    etapas: [],
    cards: [],
    consultas: [],
    tarefas: [],
  };
}

/**
 * Função única de recorte por perfil.
 * Recebe todos os dados e quem está usando, e devolve só o permitido.
 * Acesso que não está ativo, ou perfil desconhecido, não recebe nada.
 */
export function recortarPorPerfil(
  dados: DadosCrm,
  membro: MembroEquipe | null | undefined,
): DadosRecortados {
  if (!membro || membro.status !== "ativo") return vazio(dados);
  const perfil = membro.role;
  if (perfil !== "gestor" && perfil !== "medico" && perfil !== "recepcao") {
    return vazio(dados);
  }
  if (membro.organization_id !== dados.organizacao.id) return vazio(dados);

  const pessoas = dados.equipe.map((m) => ({ id: m.id, full_name: m.full_name }));
  // Ficha excluída ou absorvida numa junção não aparece para ninguém.
  const ativos = dados.pacientes.filter((p) => p.deleted_at === null && p.absorbed_at === null);

  if (perfil === "medico") {
    if (!membro.doctor_id) return vazio(dados);
    const meuMedico = membro.doctor_id;
    const pacientes = ativos.filter((p) => p.doctor_id === meuMedico);
    const ids = new Set(pacientes.map((p) => p.id));
    return {
      organizacao: dados.organizacao,
      equipe: [],
      pessoas,
      medicos: dados.medicos,
      salas: dados.salas,
      pacientes,
      eventos: dados.eventos.filter((e) => ids.has(e.patient_id)),
      etapas: dados.etapas,
      cards: dados.cards.filter((c) => ids.has(c.patient_id)),
      consultas: dados.consultas.filter((c) => c.doctor_id === meuMedico),
      tarefas: dados.tarefas.filter(
        (t) => t.owner_id === membro.id || (t.patient_id !== null && ids.has(t.patient_id)),
      ),
    };
  }

  const ids = new Set(ativos.map((p) => p.id));
  const resultado: DadosRecortados = {
    organizacao: dados.organizacao,
    equipe: perfil === "gestor" ? dados.equipe : [],
    pessoas,
    medicos: dados.medicos,
    salas: dados.salas,
    pacientes: ativos,
    eventos: dados.eventos.filter((e) => ids.has(e.patient_id)),
    etapas: dados.etapas,
    cards: dados.cards.filter((c) => ids.has(c.patient_id)),
    consultas: dados.consultas.filter((c) => ids.has(c.patient_id)),
    tarefas: dados.tarefas.filter((t) => t.patient_id === null || ids.has(t.patient_id)),
  };
  return perfil === "recepcao" ? zerarValores(resultado) : resultado;
}

/**
 * Para a recepção, todo campo de valor em dinheiro (nome terminado em
 * "_cents", como manda a regra de valores em centavos) sai zerado.
 */
export function zerarValores<T>(dados: T): T {
  if (Array.isArray(dados)) return dados.map((d) => zerarValores(d)) as T;
  if (dados !== null && typeof dados === "object") {
    const saida: Record<string, unknown> = {};
    for (const [chave, valor] of Object.entries(dados)) {
      saida[chave] = chave.endsWith("_cents") && typeof valor === "number" ? 0 : zerarValores(valor);
    }
    return saida as T;
  }
  return dados;
}

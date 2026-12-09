import type { Perfil, SituacaoAcesso, SituacaoConsulta } from "@/domain/tipos";

export const ROTULO_PERFIL: Record<Perfil, string> = {
  gestor: "Gestor",
  medico: "Médico",
  recepcao: "Recepção",
};

export const ROTULO_SITUACAO_ACESSO: Record<SituacaoAcesso, string> = {
  pendente: "Pendente",
  convidado: "Convidado",
  ativo: "Ativo",
  suspenso: "Suspenso",
};

export const ROTULO_CONSULTA: Record<SituacaoConsulta, string> = {
  agendada: "A confirmar",
  confirmada: "Confirmada",
  em_atendimento: "Em atendimento",
  realizada: "Realizada",
  cancelada: "Cancelada",
  faltou: "Faltou",
};

export const COR_CONSULTA: Record<SituacaoConsulta, string> = {
  agendada: "bg-amber-50 text-amber-800 ring-amber-200",
  confirmada: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  em_atendimento: "bg-sky-50 text-sky-800 ring-sky-200",
  realizada: "bg-marca-azul/5 text-marca-azul-medio ring-marca-azul/15",
  cancelada: "bg-marca-offwhite text-marca-azul-medio ring-marca-azul/15",
  faltou: "bg-rose-50 text-rose-800 ring-rose-200",
};

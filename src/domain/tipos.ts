/**
 * Tipos do núcleo do CRM. Seguem "Dados que o sistema guarda" do guia.
 * Não existe campo para CPF, endereço, queixa, diagnóstico ou exame.
 */

export type Perfil = "gestor" | "medico" | "recepcao";
export type SituacaoAcesso = "pendente" | "convidado" | "ativo" | "suspenso";

export type ModoIdentidade = "simular" | "aplicar" | "desligada";

export interface Organizacao {
  id: string;
  name: string;
  timezone: string;
  /** Modo da regra de junção de fichas duplicadas. */
  identity_mode: ModoIdentidade;
  /** DDD usado quando o telefone chega sem DDD. */
  default_area_code: string;
}

export interface MembroEquipe {
  id: string;
  organization_id: string;
  full_name: string;
  email: string;
  role: Perfil;
  status: SituacaoAcesso;
  /** Preenchido só para quem é médico. */
  doctor_id: string | null;
}

export interface Medico {
  id: string;
  nome: string;
}

export interface Sala {
  id: string;
  name: string;
}

export interface Paciente {
  id: string;
  organization_id: string;
  full_name: string;
  phone_e164: string | null;
  email_key: string | null;
  /** Forma de atendimento: particular ou convênio. */
  payer: string;
  origin: string;
  tags: string[];
  doctor_id: string | null;
  owner_id: string | null;
  consent_whatsapp_at: string | null;
  opt_out_at: string | null;
  created_at: string;
  deleted_at: string | null;
  /** Preenchido quando a ficha foi unida a outra (ela some das listas). */
  absorbed_at: string | null;
  merged_into_id: string | null;
}

export type TipoEventoLinhaDoTempo =
  | "contato"
  | "consulta"
  | "tarefa"
  | "funil"
  | "juncao";

export interface EventoLinhaDoTempo {
  id: string;
  patient_id: string;
  kind: TipoEventoLinhaDoTempo;
  summary: string;
  actor_id: string | null;
  created_at: string;
}

export interface EtapaFunil {
  id: string;
  name: string;
  position: number;
  /** Prazo da etapa em horas. Nulo enquanto a clínica não definir. */
  sla_hours: number | null;
  is_won: boolean;
  is_lost: boolean;
}

export interface CardFunil {
  id: string;
  patient_id: string;
  stage_id: string;
  doctor_id: string | null;
  owner_id: string | null;
  source: string;
  next_action: string | null;
  next_action_at: string | null;
  lost_reason: string | null;
  stage_updated_at: string;
}

export type SituacaoConsulta =
  | "agendada"
  | "confirmada"
  | "em_atendimento"
  | "realizada"
  | "cancelada"
  | "faltou";

export interface Consulta {
  id: string;
  patient_id: string;
  doctor_id: string;
  room_id: string | null;
  starts_at: string;
  ends_at: string;
  kind: string;
  status: SituacaoConsulta;
}

export interface Tarefa {
  id: string;
  patient_id: string | null;
  title: string;
  owner_id: string;
  due_at: string;
  done_at: string | null;
  origin: string;
}

/** Quem está usando o sistema. O perfil vem sempre do cadastro da equipe. */
export interface Usuario {
  membro: MembroEquipe;
}

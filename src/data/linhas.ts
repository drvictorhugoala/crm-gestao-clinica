/**
 * Converte as linhas do banco para os tipos que as telas já usam.
 * Funções puras: não acessam o banco. Datas sempre no formato ISO (UTC).
 */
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
  SituacaoAcesso,
  SituacaoConsulta,
  Tarefa,
  TipoEventoLinhaDoTempo,
} from "@/domain/tipos";

type Linha = Record<string, unknown>;

function texto(v: unknown): string {
  return typeof v === "string" ? v : "";
}
function textoOuNulo(v: unknown): string | null {
  return typeof v === "string" ? v : null;
}
function dataOuNulo(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
function data(v: unknown): string {
  return dataOuNulo(v) ?? new Date(0).toISOString();
}

export const COLUNAS = {
  doctors: "id, name",
  staff_members: "id, organization_id, full_name, email, role, status, doctor_id",
  rooms: "id, name",
  patients:
    "id, organization_id, full_name, phone_e164, email_key, payer, origin, tags, doctor_id, owner_id, consent_whatsapp_at, opt_out_at, created_at, deleted_at, absorbed_at, merged_into_id",
  timeline_events: "id, patient_id, kind, summary, actor_id, created_at",
  funnel_stages: "id, name, position, sla_hours, is_won, is_lost",
  funnel_cards:
    "id, patient_id, stage_id, doctor_id, owner_id, source, next_action, next_action_at, lost_reason, stage_updated_at",
  appointments: "id, patient_id, doctor_id, room_id, starts_at, ends_at, kind, status",
  tasks: "id, patient_id, title, owner_id, due_at, done_at, origin",
} as const;

export function paraMedico(l: Linha): Medico {
  return { id: texto(l.id), nome: texto(l.name) };
}

export function paraMembro(l: Linha): MembroEquipe {
  return {
    id: texto(l.id),
    organization_id: texto(l.organization_id),
    full_name: texto(l.full_name),
    email: texto(l.email),
    // Valor fora da lista vira um perfil que o recorte nega.
    role: texto(l.role) as Perfil,
    status: texto(l.status) as SituacaoAcesso,
    doctor_id: textoOuNulo(l.doctor_id),
  };
}

export function paraPaciente(l: Linha): Paciente {
  return {
    id: texto(l.id),
    organization_id: texto(l.organization_id),
    full_name: texto(l.full_name),
    phone_e164: textoOuNulo(l.phone_e164),
    email_key: textoOuNulo(l.email_key),
    payer: texto(l.payer),
    origin: texto(l.origin),
    tags: Array.isArray(l.tags) ? l.tags.filter((t): t is string => typeof t === "string") : [],
    doctor_id: textoOuNulo(l.doctor_id),
    owner_id: textoOuNulo(l.owner_id),
    consent_whatsapp_at: dataOuNulo(l.consent_whatsapp_at),
    opt_out_at: dataOuNulo(l.opt_out_at),
    created_at: data(l.created_at),
    deleted_at: dataOuNulo(l.deleted_at),
    absorbed_at: dataOuNulo(l.absorbed_at),
    merged_into_id: textoOuNulo(l.merged_into_id),
  };
}

/** Colunas da organização que as telas e as ações usam. */
export const COLUNAS_ORGANIZACAO = "id, name, timezone, identity_mode, default_area_code";

export function paraOrganizacao(l: Linha): Organizacao {
  const modo = texto(l.identity_mode);
  return {
    id: texto(l.id),
    name: texto(l.name),
    timezone: texto(l.timezone),
    // Valor desconhecido vira "desligada": na dúvida, a regra não une nada.
    identity_mode: modo === "simular" || modo === "aplicar" || modo === "desligada" ? modo : "desligada",
    default_area_code: texto(l.default_area_code),
  };
}

export function paraEvento(l: Linha): EventoLinhaDoTempo {
  return {
    id: texto(l.id),
    patient_id: texto(l.patient_id),
    kind: texto(l.kind) as TipoEventoLinhaDoTempo,
    summary: texto(l.summary),
    actor_id: textoOuNulo(l.actor_id),
    created_at: data(l.created_at),
  };
}

export function paraEtapa(l: Linha): EtapaFunil {
  return {
    id: texto(l.id),
    name: texto(l.name),
    position: typeof l.position === "number" ? l.position : 0,
    sla_hours: typeof l.sla_hours === "number" ? l.sla_hours : null,
    is_won: l.is_won === true,
    is_lost: l.is_lost === true,
  };
}

export function paraCard(l: Linha): CardFunil {
  return {
    id: texto(l.id),
    patient_id: texto(l.patient_id),
    stage_id: texto(l.stage_id),
    doctor_id: textoOuNulo(l.doctor_id),
    owner_id: textoOuNulo(l.owner_id),
    source: texto(l.source),
    next_action: textoOuNulo(l.next_action),
    next_action_at: dataOuNulo(l.next_action_at),
    lost_reason: textoOuNulo(l.lost_reason),
    stage_updated_at: data(l.stage_updated_at),
  };
}

export function paraConsulta(l: Linha): Consulta {
  return {
    id: texto(l.id),
    patient_id: texto(l.patient_id),
    doctor_id: texto(l.doctor_id),
    room_id: textoOuNulo(l.room_id),
    starts_at: data(l.starts_at),
    ends_at: data(l.ends_at),
    kind: texto(l.kind),
    status: texto(l.status) as SituacaoConsulta,
  };
}

export function paraTarefa(l: Linha): Tarefa {
  return {
    id: texto(l.id),
    patient_id: textoOuNulo(l.patient_id),
    title: texto(l.title),
    owner_id: texto(l.owner_id),
    due_at: data(l.due_at),
    done_at: dataOuNulo(l.done_at),
    origin: texto(l.origin),
  };
}

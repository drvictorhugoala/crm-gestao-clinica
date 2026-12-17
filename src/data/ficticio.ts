/**
 * Dados FICTÍCIOS para a Etapa 2. Nenhum nome, telefone ou e-mail é real.
 * Telefones na faixa +55 11 90000-00xx e e-mails no domínio .test (reservado
 * para testes). As datas são geradas em torno do dia de hoje para as telas
 * sempre terem o que mostrar.
 */
import { diaNoFuso, formatarDataHora, somarDias } from "@/domain/datas";
import type { DadosCrm } from "@/domain/recorte";
import type {
  CardFunil,
  Consulta,
  EtapaFunil,
  EventoLinhaDoTempo,
  MembroEquipe,
  Paciente,
  SituacaoConsulta,
  Tarefa,
} from "@/domain/tipos";

export const FUSO_FICTICIO = "America/Sao_Paulo";
const ORG = "org-aurora";
const HORA = 60 * 60 * 1000;

/** Instante de um dia/hora no fuso fictício (UTC-3, sem horário de verão). */
function instante(dia: string, hora: string): string {
  return new Date(`${dia}T${hora}:00-03:00`).toISOString();
}

function horasAtras(agora: Date, horas: number): string {
  return new Date(agora.getTime() - horas * HORA).toISOString();
}

const equipe: MembroEquipe[] = [
  { id: "eq-paulo", organization_id: ORG, full_name: "Paulo R.", email: "paulo@clinica-aurora.test", role: "gestor", status: "ativo", doctor_id: null },
  { id: "eq-helena", organization_id: ORG, full_name: "Dra. Helena Lima", email: "helena@clinica-aurora.test", role: "medico", status: "ativo", doctor_id: "med-helena" },
  { id: "eq-bruno", organization_id: ORG, full_name: "Dr. Bruno Teixeira", email: "bruno@clinica-aurora.test", role: "medico", status: "ativo", doctor_id: "med-bruno" },
  { id: "eq-marina", organization_id: ORG, full_name: "Marina S.", email: "marina@clinica-aurora.test", role: "recepcao", status: "ativo", doctor_id: null },
  { id: "eq-joana", organization_id: ORG, full_name: "Joana P.", email: "joana@clinica-aurora.test", role: "recepcao", status: "convidado", doctor_id: null },
];

/**
 * Etapas do funil do guia (Etapa 6). Os prazos são FICTÍCIOS, só para mostrar
 * o selo "Atrasado". A clínica define os prazos reais.
 */
const etapas: EtapaFunil[] = [
  { id: "etapa-primeiro-contato", name: "Primeiro contato", position: 1, sla_hours: 24, is_won: false, is_lost: false },
  { id: "etapa-em-conversa", name: "Em conversa", position: 2, sla_hours: 48, is_won: false, is_lost: false },
  { id: "etapa-consulta-agendada", name: "Consulta agendada", position: 3, sla_hours: null, is_won: false, is_lost: false },
  { id: "etapa-compareceu", name: "Compareceu", position: 4, sla_hours: 168, is_won: false, is_lost: false },
  { id: "etapa-retorno-marcado", name: "Retorno marcado", position: 5, sla_hours: null, is_won: true, is_lost: false },
  { id: "etapa-perdido", name: "Perdido", position: 6, sla_hours: null, is_won: false, is_lost: true },
];

interface ConsultaBase {
  dias: number; // dias a partir de hoje (negativo = passado)
  hora: string;
  sala: string;
  tipo: string;
  status: SituacaoConsulta;
}

interface PacienteBase {
  id: string;
  nome: string;
  medico: "med-helena" | "med-bruno";
  convenio: boolean;
  origem: string;
  criadoDiasAtras: number;
  etapa: string;
  horasNaEtapa: number;
  motivoPerda?: string;
  aceitaMensagens: boolean;
  descadastro?: boolean;
  consultas: ConsultaBase[];
}

const base: PacienteBase[] = [
  { id: "p01", nome: "Beatriz T.", medico: "med-helena", convenio: false, origem: "Indicação", criadoDiasAtras: 2, etapa: "etapa-primeiro-contato", horasNaEtapa: 30, aceitaMensagens: true, consultas: [] },
  { id: "p02", nome: "Carlos M.", medico: "med-bruno", convenio: true, origem: "Instagram", criadoDiasAtras: 1, etapa: "etapa-primeiro-contato", horasNaEtapa: 3, aceitaMensagens: true, consultas: [] },
  { id: "p03", nome: "Daniela R.", medico: "med-helena", convenio: false, origem: "Google", criadoDiasAtras: 5, etapa: "etapa-em-conversa", horasNaEtapa: 60, aceitaMensagens: false, consultas: [] },
  { id: "p04", nome: "Eduardo L.", medico: "med-bruno", convenio: false, origem: "Site", criadoDiasAtras: 4, etapa: "etapa-em-conversa", horasNaEtapa: 10, aceitaMensagens: true, consultas: [] },
  { id: "p05", nome: "Fernanda K.", medico: "med-helena", convenio: true, origem: "WhatsApp", criadoDiasAtras: 12, etapa: "etapa-consulta-agendada", horasNaEtapa: 100, aceitaMensagens: true, consultas: [{ dias: 0, hora: "09:00", sala: "sala-1", tipo: "Primeira consulta", status: "confirmada" }] },
  { id: "p06", nome: "Gustavo N.", medico: "med-bruno", convenio: false, origem: "Indicação", criadoDiasAtras: 9, etapa: "etapa-consulta-agendada", horasNaEtapa: 80, aceitaMensagens: true, consultas: [{ dias: 0, hora: "10:30", sala: "sala-2", tipo: "Primeira consulta", status: "agendada" }] },
  { id: "p07", nome: "Isabela F.", medico: "med-helena", convenio: false, origem: "Instagram", criadoDiasAtras: 15, etapa: "etapa-consulta-agendada", horasNaEtapa: 120, aceitaMensagens: true, consultas: [{ dias: 1, hora: "14:00", sala: "sala-1", tipo: "Primeira consulta", status: "agendada" }] },
  { id: "p08", nome: "João V.", medico: "med-bruno", convenio: true, origem: "Google", criadoDiasAtras: 20, etapa: "etapa-consulta-agendada", horasNaEtapa: 150, aceitaMensagens: true, consultas: [{ dias: 1, hora: "08:30", sala: "sala-2", tipo: "Primeira consulta", status: "confirmada" }] },
  { id: "p09", nome: "Larissa Q.", medico: "med-helena", convenio: false, origem: "Indicação", criadoDiasAtras: 25, etapa: "etapa-compareceu", horasNaEtapa: 72, aceitaMensagens: true, consultas: [{ dias: -3, hora: "15:00", sala: "sala-1", tipo: "Primeira consulta", status: "realizada" }] },
  { id: "p10", nome: "Mateus G.", medico: "med-bruno", convenio: false, origem: "Site", criadoDiasAtras: 40, etapa: "etapa-compareceu", horasNaEtapa: 240, aceitaMensagens: true, consultas: [{ dias: -10, hora: "11:00", sala: "sala-2", tipo: "Primeira consulta", status: "realizada" }] },
  { id: "p11", nome: "Natália B.", medico: "med-helena", convenio: true, origem: "Indicação", criadoDiasAtras: 50, etapa: "etapa-retorno-marcado", horasNaEtapa: 400, aceitaMensagens: true, consultas: [{ dias: -20, hora: "09:30", sala: "sala-1", tipo: "Primeira consulta", status: "realizada" }, { dias: 10, hora: "09:30", sala: "sala-1", tipo: "Retorno", status: "agendada" }] },
  { id: "p12", nome: "Otávio C.", medico: "med-bruno", convenio: false, origem: "Instagram", criadoDiasAtras: 35, etapa: "etapa-perdido", horasNaEtapa: 500, motivoPerda: "Financeiro", aceitaMensagens: false, descadastro: true, consultas: [] },
  { id: "p13", nome: "Paula D.", medico: "med-helena", convenio: false, origem: "Google", criadoDiasAtras: 18, etapa: "etapa-em-conversa", horasNaEtapa: 40, aceitaMensagens: true, consultas: [{ dias: -2, hora: "16:00", sala: "sala-1", tipo: "Primeira consulta", status: "faltou" }] },
  { id: "p14", nome: "Renato H.", medico: "med-bruno", convenio: true, origem: "WhatsApp", criadoDiasAtras: 6, etapa: "etapa-consulta-agendada", horasNaEtapa: 50, aceitaMensagens: true, consultas: [{ dias: 2, hora: "11:00", sala: "sala-2", tipo: "Primeira consulta", status: "agendada" }] },
];

/** Gera o conjunto fictício completo em torno do instante "agora". */
export function gerarDadosFicticios(agora: Date): DadosCrm {
  const hoje = diaNoFuso(agora, FUSO_FICTICIO);
  const nomeEtapa = new Map(etapas.map((e) => [e.id, e.name]));

  const pacientes: Paciente[] = [];
  const cards: CardFunil[] = [];
  const consultas: Consulta[] = [];
  const eventos: EventoLinhaDoTempo[] = [];

  for (const [i, p] of base.entries()) {
    const numero = String(i + 1).padStart(2, "0");
    const criado = horasAtras(agora, p.criadoDiasAtras * 24);
    pacientes.push({
      id: p.id,
      organization_id: ORG,
      full_name: p.nome,
      phone_e164: `+55119000000${numero}`,
      email_key: `paciente${numero}@exemplo.test`,
      payer: p.convenio ? "Convênio Exemplo" : "Particular",
      origin: p.origem,
      tags: [],
      doctor_id: p.medico,
      owner_id: "eq-marina",
      consent_whatsapp_at: p.aceitaMensagens ? criado : null,
      opt_out_at: p.descadastro ? horasAtras(agora, p.horasNaEtapa) : null,
      created_at: criado,
      deleted_at: null,
      absorbed_at: null,
      merged_into_id: null,
    });
    eventos.push({ id: `ev-${p.id}-contato`, patient_id: p.id, kind: "contato", summary: `Primeiro contato (origem: ${p.origem})`, actor_id: "eq-marina", created_at: criado });

    const desdeEtapa = horasAtras(agora, p.horasNaEtapa);
    cards.push({
      id: `card-${p.id}`,
      patient_id: p.id,
      stage_id: p.etapa,
      doctor_id: p.medico,
      owner_id: "eq-marina",
      source: p.origem,
      next_action: null,
      next_action_at: null,
      lost_reason: p.motivoPerda ?? null,
      stage_updated_at: desdeEtapa,
    });
    const resumoEtapa = p.motivoPerda
      ? `Card movido para ${nomeEtapa.get(p.etapa)} (motivo: ${p.motivoPerda})`
      : `Card movido para ${nomeEtapa.get(p.etapa)}`;
    eventos.push({ id: `ev-${p.id}-funil`, patient_id: p.id, kind: "funil", summary: resumoEtapa, actor_id: "eq-marina", created_at: desdeEtapa });

    for (const [j, c] of p.consultas.entries()) {
      const dia = somarDias(hoje, c.dias);
      const inicio = instante(dia, c.hora);
      const fim = new Date(new Date(inicio).getTime() + 30 * 60 * 1000).toISOString();
      consultas.push({ id: `cons-${p.id}-${j}`, patient_id: p.id, doctor_id: p.medico, room_id: c.sala, starts_at: inicio, ends_at: fim, kind: c.tipo, status: c.status });
      eventos.push({ id: `ev-${p.id}-cons-${j}`, patient_id: p.id, kind: "consulta", summary: `${c.tipo} para ${formatarDataHora(inicio, FUSO_FICTICIO)} (${c.status.replace("_", " ")})`, actor_id: "eq-marina", created_at: horasAtras(agora, Math.max(p.criadoDiasAtras * 24 - 2, 1)) });
    }
  }

  const tarefas: Tarefa[] = [
    { id: "t1", patient_id: "p07", title: "Confirmar a consulta de amanhã", owner_id: "eq-marina", due_at: instante(hoje, "17:00"), done_at: null, origin: "Agendador" },
    { id: "t2", patient_id: "p01", title: "Responder o primeiro contato", owner_id: "eq-marina", due_at: instante(somarDias(hoje, -1), "18:00"), done_at: null, origin: "Manual" },
    { id: "t3", patient_id: "p13", title: "Ligar para remarcar após a falta", owner_id: "eq-marina", due_at: instante(hoje, "12:00"), done_at: null, origin: "Agendador" },
    { id: "t4", patient_id: "p10", title: "Marcar o retorno", owner_id: "eq-marina", due_at: instante(somarDias(hoje, -2), "10:00"), done_at: null, origin: "Agendador" },
    { id: "t5", patient_id: "p03", title: "Avaliar encaixe na agenda", owner_id: "eq-helena", due_at: instante(hoje, "16:00"), done_at: null, origin: "Manual" },
    { id: "t6", patient_id: null, title: "Conferir os indicadores da semana", owner_id: "eq-paulo", due_at: instante(hoje, "10:00"), done_at: null, origin: "Manual" },
    { id: "t7", patient_id: "p05", title: "Confirmar a consulta de hoje", owner_id: "eq-marina", due_at: instante(somarDias(hoje, -1), "17:00"), done_at: horasAtras(agora, 20), origin: "Agendador" },
    { id: "t8", patient_id: "p14", title: "Enviar a localização da clínica", owner_id: "eq-marina", due_at: instante(somarDias(hoje, 1), "10:00"), done_at: null, origin: "Manual" },
  ];

  return {
    organizacao: { id: ORG, name: "Clínica Aurora (fictícia)", timezone: FUSO_FICTICIO, identity_mode: "simular", default_area_code: "61" },
    equipe,
    medicos: [
      { id: "med-helena", nome: "Dra. Helena Lima" },
      { id: "med-bruno", nome: "Dr. Bruno Teixeira" },
    ],
    salas: [
      { id: "sala-1", name: "Sala 1" },
      { id: "sala-2", name: "Sala 2" },
    ],
    pacientes,
    eventos,
    etapas,
    cards,
    consultas,
    tarefas,
  };
}

/**
 * Monta o SQL da carga de DEMONSTRAÇÃO a partir dos dados fictícios da
 * Etapa 2, para o banco de teste mostrar as mesmas telas.
 *
 * - Identificadores fixos (uuidDemo): pode rodar várias vezes sem duplicar.
 * - Toda gravação é "insere ou atualiza" com lista explícita de campos.
 *   Nada é apagado.
 * - As datas ficam relativas ao dia em que o SQL roda (meia-noite no fuso da
 *   clínica), para a agenda e o funil sempre terem o que mostrar.
 */
import type { DadosCrm } from "@/domain/recorte";
import { uuidDemo } from "./uuid-demo";

export const SLUG_DEMO = "clinica-aurora-ficticia";

function texto(v: string | null | undefined): string {
  if (v === null || v === undefined) return "null";
  return `'${v.replace(/'/g, "''")}'`;
}

function lista(v: string[]): string {
  return v.length === 0 ? "'{}'::text[]" : `array[${v.map(texto).join(", ")}]::text[]`;
}

/** Inserir ou atualizar, nunca apagar. */
function upsert(tabela: string, colunas: string[], linhas: string[][], atualizar: string[]): string {
  const valores = linhas.map((l) => `  (${l.join(", ")})`).join(",\n");
  const sets = atualizar.map((c) => `${c} = excluded.${c}`).join(", ");
  return `insert into crm.${tabela} (${colunas.join(", ")}) values\n${valores}\non conflict (id) do update set ${sets};\n`;
}

/**
 * @param dados conjunto gerado por gerarDadosFicticios(ancora)
 * @param ancora o mesmo instante usado para gerar os dados
 */
export function gerarSqlDemo(dados: DadosCrm, ancora: Date): string {
  const fuso = dados.organizacao.timezone;
  // Meia-noite do dia da âncora, no fuso da clínica (sem horário de verão).
  const diaDaAncora = new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit" }).format(ancora);
  const deslocamento = new Intl.DateTimeFormat("en-US", { timeZone: fuso, timeZoneName: "longOffset" })
    .formatToParts(ancora)
    .find((p) => p.type === "timeZoneName")!
    .value.replace("GMT", "") || "+00:00";
  const meiaNoite = new Date(`${diaDaAncora}T00:00:00${deslocamento}`).getTime();

  const dia0 = "dia0"; // variável do bloco: meia-noite de hoje no fuso da clínica
  const quando = (iso: string | null): string => {
    if (iso === null) return "null";
    const segundos = Math.round((new Date(iso).getTime() - meiaNoite) / 1000);
    return `${dia0} + interval '${segundos} seconds'`;
  };

  const org = "org"; // variável do bloco: a organização fictícia
  const id = (chave: string | null): string => (chave === null ? "null" : texto(uuidDemo(chave)));
  const etapaPorId = new Map(dados.etapas.map((e) => [e.id, e.name]));
  const salaPorId = new Map(dados.salas.map((s) => [s.id, s.name]));
  const etapa = (idEtapa: string): string =>
    `(select id from crm.funnel_stages where organization_id = ${org} and name = ${texto(etapaPorId.get(idEtapa) ?? "?")})`;
  const sala = (idSala: string | null): string =>
    idSala === null ? "null" : `(select id from crm.rooms where organization_id = ${org} and name = ${texto(salaPorId.get(idSala) ?? "?")})`;

  const partes: string[] = [
    "-- Carga de DEMONSTRAÇÃO (dados fictícios). Gerado por scripts/gerar-seed-demo.ts.",
    "-- Não edite à mão. Rodar de novo não duplica: atualiza os mesmos registros.",
    "-- Precisa do 01_dados_iniciais.sql rodado antes.",
    "",
    "do $demo$",
    "declare",
    `  org uuid := (select id from crm.organizations where slug = ${texto(SLUG_DEMO)});`,
    `  dia0 timestamptz := date_trunc('day', now() at time zone ${texto(fuso)}) at time zone ${texto(fuso)};`,
    "begin",
    "if org is null then",
    "  raise exception 'Organização fictícia não encontrada: rode 01_dados_iniciais.sql antes.';",
    "end if;",
    "",
  ];

  partes.push(upsert("doctors", ["id", "organization_id", "name"],
    dados.medicos.map((m) => [id(m.id), org, texto(m.nome)]), ["name"]));

  partes.push(upsert("staff_members", ["id", "organization_id", "full_name", "email", "doctor_id", "role", "status"],
    dados.equipe.map((m) => [id(m.id), org, texto(m.full_name), texto(m.email), id(m.doctor_id), texto(m.role), texto(m.status)]),
    ["full_name", "email", "doctor_id", "role", "status"]));

  partes.push(upsert("patients",
    ["id", "organization_id", "full_name", "phone_e164", "email_key", "payer", "origin", "tags", "doctor_id", "owner_id", "consent_whatsapp_at", "opt_out_at", "created_at"],
    dados.pacientes.map((p) => [id(p.id), org, texto(p.full_name), texto(p.phone_e164), texto(p.email_key), texto(p.payer), texto(p.origin), lista(p.tags), id(p.doctor_id), id(p.owner_id), quando(p.consent_whatsapp_at), quando(p.opt_out_at), quando(p.created_at)]),
    ["full_name", "phone_e164", "email_key", "payer", "origin", "tags", "doctor_id", "owner_id", "consent_whatsapp_at", "opt_out_at", "created_at"]));

  partes.push(upsert("timeline_events", ["id", "organization_id", "patient_id", "kind", "summary", "actor_id", "created_at"],
    dados.eventos.map((e) => [id(e.id), org, id(e.patient_id), texto(e.kind), texto(e.summary), id(e.actor_id), quando(e.created_at)]),
    ["patient_id", "kind", "summary", "actor_id", "created_at"]));

  partes.push(upsert("funnel_cards",
    ["id", "organization_id", "patient_id", "stage_id", "doctor_id", "owner_id", "source", "next_action", "next_action_at", "lost_reason", "stage_updated_at"],
    dados.cards.map((c) => [id(c.id), org, id(c.patient_id), etapa(c.stage_id), id(c.doctor_id), id(c.owner_id), texto(c.source), texto(c.next_action), quando(c.next_action_at), texto(c.lost_reason), quando(c.stage_updated_at)]),
    ["patient_id", "stage_id", "doctor_id", "owner_id", "source", "next_action", "next_action_at", "lost_reason", "stage_updated_at"]));

  partes.push(upsert("appointments",
    ["id", "organization_id", "patient_id", "doctor_id", "room_id", "starts_at", "ends_at", "kind", "status", "request_key"],
    dados.consultas.map((c) => [id(c.id), org, id(c.patient_id), id(c.doctor_id), sala(c.room_id), quando(c.starts_at), quando(c.ends_at), texto(c.kind), texto(c.status), texto(`demo:${c.id}`)]),
    ["patient_id", "doctor_id", "room_id", "starts_at", "ends_at", "kind", "status"]));

  partes.push(upsert("tasks", ["id", "organization_id", "patient_id", "title", "owner_id", "due_at", "done_at", "origin"],
    dados.tarefas.map((t) => [id(t.id), org, id(t.patient_id), texto(t.title), id(t.owner_id), quando(t.due_at), quando(t.done_at), texto(t.origin)]),
    ["patient_id", "title", "owner_id", "due_at", "done_at", "origin"]));

  partes.push("end", "$demo$;", "");
  return partes.join("\n");
}

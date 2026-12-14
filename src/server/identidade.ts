import "server-only";
import { chaveDoPar, type FichaIdentidade } from "@/domain/identidade";
import type { ClienteServico } from "./supabase";

/**
 * Leituras e gravações da regra de identidade. A junção e o desfazer rodam
 * em funções do banco (crm.unir_fichas e crm.desfazer_juncao), cada uma numa
 * só transação: ou tudo muda, ou nada muda.
 */

function falha(o_que: string, codigo?: string): Error {
  // Sem dado de paciente na mensagem: só o que falhou e o código.
  return new Error(`Falha ao ${o_que} (código ${codigo ?? "desconhecido"}).`);
}

/** Todas as fichas ativas da clínica (sem recorte: só para a regra, no servidor). */
export async function fichasParaIdentidade(banco: ClienteServico, orgId: string): Promise<FichaIdentidade[]> {
  const fichas: FichaIdentidade[] = [];
  for (let pagina = 0; pagina < 200; pagina++) {
    const { data, error } = await banco
      .from("patients")
      .select("id, phone_e164, email_key, created_at")
      .eq("organization_id", orgId)
      .is("deleted_at", null)
      .is("absorbed_at", null)
      .order("id")
      .range(pagina * 1000, pagina * 1000 + 999);
    if (error) throw falha("ler as fichas", error.code);
    for (const l of data ?? []) {
      fichas.push({ id: l.id, phone_e164: l.phone_e164, email_key: l.email_key, created_at: new Date(l.created_at).toISOString() });
    }
    if (!data || data.length < 1000) return fichas;
  }
  throw new Error("Leitura das fichas passou do limite de segurança.");
}

export interface Revisao {
  id: string;
  patient_a: string;
  patient_b: string;
  reason: string;
  status: "pendente" | "unir" | "manter_separado";
  created_at: string;
}

export async function lerRevisoes(banco: ClienteServico, orgId: string): Promise<Revisao[]> {
  const { data, error } = await banco
    .from("identity_reviews")
    .select("id, patient_a, patient_b, reason, status, created_at")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(2000);
  if (error) throw falha("ler a fila de revisão", error.code);
  return (data ?? []) as Revisao[];
}

/** Pares que uma pessoa já decidiu manter separados. */
export function paresSeparados(revisoes: Revisao[]): Set<string> {
  return new Set(revisoes.filter((r) => r.status === "manter_separado").map((r) => chaveDoPar(r.patient_a, r.patient_b)));
}

export interface Juncao {
  id: string;
  survivor_id: string;
  absorbed_id: string;
  reason: string;
  created_at: string;
  reverted_at: string | null;
}

export async function lerJuncoes(banco: ClienteServico, orgId: string, filtro?: { sobrevivente?: string }): Promise<Juncao[]> {
  let consulta = banco
    .from("patient_merges")
    .select("id, survivor_id, absorbed_id, reason, created_at, reverted_at")
    .eq("organization_id", orgId)
    .is("reverted_at", null);
  if (filtro?.sobrevivente) consulta = consulta.eq("survivor_id", filtro.sobrevivente);
  const { data, error } = await consulta.order("created_at", { ascending: false }).limit(50);
  if (error) throw falha("ler as junções", error.code);
  return (data ?? []) as Juncao[];
}

/** Nome das fichas absorvidas (que não aparecem mais nas listas). */
export async function nomesDasFichas(banco: ClienteServico, orgId: string, ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await banco.from("patients").select("id, full_name").eq("organization_id", orgId).in("id", ids);
  if (error) throw falha("ler as fichas", error.code);
  return new Map((data ?? []).map((l) => [l.id as string, l.full_name as string]));
}

/** Une a ficha absorvida à sobrevivente. Devolve o id da junção. */
export async function unirFichas(
  banco: ClienteServico,
  p: { orgId: string; sobrevivente: string; absorvida: string; motivo: string; autor: string | null },
): Promise<string> {
  const { data, error } = await banco.rpc("unir_fichas", {
    p_org: p.orgId,
    p_sobrevivente: p.sobrevivente,
    p_absorvida: p.absorvida,
    p_motivo: p.motivo,
    p_autor: p.autor,
  });
  if (error) throw falha("unir as fichas", error.code);
  return data as string;
}

export type ResultadoDesfazer = "ok" | "mais_recente_primeiro" | "invalida";

export async function desfazerJuncao(banco: ClienteServico, p: { orgId: string; juncao: string; autor: string | null }): Promise<ResultadoDesfazer> {
  const { error } = await banco.rpc("desfazer_juncao", { p_org: p.orgId, p_juncao: p.juncao, p_autor: p.autor });
  if (!error) return "ok";
  if (error.message?.includes("desfazer_a_mais_recente_primeiro")) return "mais_recente_primeiro";
  if (error.message?.includes("juncao_invalida")) return "invalida";
  throw falha("desfazer a junção", error.code);
}

/**
 * Junções que trouxeram outras fichas para esta (para o botão Desfazer).
 * Quem chama já conferiu que o usuário vê esta ficha.
 */
export async function juncoesDaFicha(banco: ClienteServico, orgId: string, fichaId: string): Promise<(Juncao & { nome: string })[]> {
  const juncoes = await lerJuncoes(banco, orgId, { sobrevivente: fichaId });
  const nomes = await nomesDasFichas(banco, orgId, juncoes.map((j) => j.absorbed_id));
  return juncoes.map((j) => ({ ...j, nome: nomes.get(j.absorbed_id) ?? "Ficha unida" }));
}

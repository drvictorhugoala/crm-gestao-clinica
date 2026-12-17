import "server-only";
import type { ClienteServico } from "./supabase";

/** Ações registradas na auditoria. Nunca com dado de paciente. */
export type AcaoAuditada =
  | "primeiro_gestor"
  | "convite"
  | "convite_reenviado"
  | "primeiro_acesso"
  | "suspensao"
  | "reativacao"
  | "mudanca_perfil"
  | "login_bloqueado"
  | "acesso_negado"
  | "juncao"
  | "juncao_desfeita"
  | "identidade_config"
  | "importacao";

export interface EventoAuditoria {
  organizationId: string;
  actorId: string | null;
  action: AcaoAuditada;
  targetType?: string;
  targetId?: string;
  outcome: string;
}

/** Grava o evento. Se não conseguir gravar, a ação não segue (erro). */
export async function registrarAuditoria(banco: ClienteServico, e: EventoAuditoria): Promise<void> {
  const { error } = await banco.from("audit_events").insert({
    organization_id: e.organizationId,
    actor_id: e.actorId,
    action: e.action,
    target_type: e.targetType ?? null,
    target_id: e.targetId ?? null,
    outcome: e.outcome,
  });
  if (error) throw new Error(`Falha ao gravar a auditoria (código ${error.code ?? "desconhecido"}).`);
}

export interface LinhaAuditoria {
  id: number;
  actor_id: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  outcome: string;
  created_at: string;
}

/** Últimos eventos da clínica. Quem chama confere antes se o perfil pode ver. */
export async function listarAuditoria(banco: ClienteServico, organizationId: string, limite = 200): Promise<LinhaAuditoria[]> {
  const { data, error } = await banco
    .from("audit_events")
    .select("id, actor_id, action, target_type, target_id, outcome, created_at")
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false })
    .limit(limite);
  if (error) throw new Error(`Falha ao ler a auditoria (código ${error.code ?? "desconhecido"}).`);
  return (data ?? []) as LinhaAuditoria[];
}

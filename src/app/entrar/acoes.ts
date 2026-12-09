"use server";

import { redirect } from "next/navigation";
import { normalizarEmail } from "@/domain/equipe";
import { estaBloqueado, registrarFalha, type RegistroTentativas } from "@/domain/limite";
import { registrarAuditoria } from "@/server/auditoria";
import { carregarAmbiente, hashDoIdentificador } from "@/server/sessao";
import { clienteSessao } from "@/server/supabase";
import type { EstadoForm } from "../_componentes/formulario";

const RESPOSTA_PADRAO = "E-mail ou senha incorretos.";
const RESPOSTA_BLOQUEIO = "Muitas tentativas. Espere 15 minutos e tente de novo.";

/**
 * Login. A resposta é a mesma exista ou não o e-mail. Depois de 5 erros em
 * 15 minutos, bloqueia (o contador guarda só o código embaralhado do e-mail).
 */
export async function entrar(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const amb = await carregarAmbiente();
  if (!amb) return { erro: "A configuração do sistema está incompleta. Ninguém entra até ela ser concluída." };
  const { config, banco, org } = amb;

  const email = normalizarEmail(String(dados.get("email") ?? ""));
  const senha = String(dados.get("senha") ?? "");
  const chave = hashDoIdentificador(config, email);
  const agora = new Date();

  const { data: reg } = await banco.from("auth_rate_limits").select("attempts, window_start").eq("key_hash", chave).maybeSingle();
  if (estaBloqueado(reg as RegistroTentativas | null, agora)) return { erro: RESPOSTA_BLOQUEIO };

  const falhar = async (): Promise<EstadoForm> => {
    const { registro, acabouDeBloquear } = registrarFalha(reg as RegistroTentativas | null, agora);
    await banco.from("auth_rate_limits").upsert({ key_hash: chave, ...registro });
    if (acabouDeBloquear) {
      await registrarAuditoria(banco, { organizationId: org.id, actorId: null, action: "login_bloqueado", targetType: "login", outcome: "5 tentativas em 15 minutos" });
      return { erro: RESPOSTA_BLOQUEIO };
    }
    return { erro: RESPOSTA_PADRAO };
  };

  if (!email || !senha) return falhar();

  const sessao = await clienteSessao(config);
  const { data, error } = await sessao.auth.signInWithPassword({ email, password: senha });
  if (error || !data.user) return falhar();

  // Só entra quem está ativo na equipe desta clínica.
  const { data: membro } = await banco
    .from("staff_members")
    .select("id, status")
    .eq("organization_id", org.id)
    .eq("auth_user_id", data.user.id)
    .maybeSingle();
  if (!membro || membro.status !== "ativo") {
    await sessao.auth.signOut({ scope: "local" });
    if (membro) {
      await registrarAuditoria(banco, { organizationId: org.id, actorId: membro.id, action: "acesso_negado", targetType: "login", outcome: `situação: ${membro.status}` });
    }
    return falhar();
  }

  await banco.from("auth_rate_limits").upsert({ key_hash: chave, attempts: 0, window_start: agora.toISOString() });
  redirect("/");
}

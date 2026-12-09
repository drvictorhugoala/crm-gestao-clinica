"use server";

import { redirect } from "next/navigation";
import { validarSenha } from "@/domain/equipe";
import { registrarAuditoria } from "@/server/auditoria";
import { carregarAmbiente, membroDaSessao } from "@/server/sessao";
import { clienteSessao } from "@/server/supabase";
import type { EstadoForm } from "../_componentes/formulario";

/** Cria (ou troca) a senha de quem entrou pelo link de primeiro acesso. */
export async function definirSenha(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const amb = await carregarAmbiente();
  if (!amb) return { erro: "A configuração do sistema está incompleta." };
  const { config, banco, org } = amb;

  const membro = await membroDaSessao(config, banco, org);
  if (!membro || (membro.status !== "convidado" && membro.status !== "ativo")) {
    return { erro: "Este link não vale mais. Peça um novo convite ao gestor." };
  }

  const problema = validarSenha(String(dados.get("senha") ?? ""), String(dados.get("confirmacao") ?? ""));
  if (problema) return { erro: problema };

  const sessao = await clienteSessao(config);
  const { data: usuario } = await sessao.auth.getUser();
  if (!usuario.user) return { erro: "Sessão expirada. Abra o link de novo ou peça um novo convite." };
  const { error } = await sessao.auth.updateUser({ password: String(dados.get("senha")) });
  if (error) return { erro: "Não foi possível salvar a senha. Tente outra senha." };

  // Marca no login (campo que só o servidor altera) que a senha já existe.
  await banco.auth.admin.updateUserById(usuario.user.id, {
    app_metadata: { ...usuario.user.app_metadata, crm_senha_definida: true },
  });

  if (membro.status === "convidado") {
    const { error: erroEquipe } = await banco
      .from("staff_members")
      .update({ status: "ativo", updated_at: new Date().toISOString() })
      .eq("id", membro.id)
      .eq("organization_id", org.id)
      .eq("status", "convidado");
    if (erroEquipe) return { erro: "Não foi possível ativar o acesso. Tente de novo." };
    await registrarAuditoria(banco, { organizationId: org.id, actorId: membro.id, action: "primeiro_acesso", targetType: "staff_member", targetId: membro.id, outcome: "senha criada, acesso ativo" });
  }
  redirect("/");
}

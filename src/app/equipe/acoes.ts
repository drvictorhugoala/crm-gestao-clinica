"use server";

import { revalidatePath } from "next/cache";
import { COLUNAS, paraMedico, paraMembro } from "@/data/linhas";
import {
  ehPerfil,
  normalizarEmail,
  podeConvidarMais,
  podeMudarPerfil,
  podeSuspender,
  situacaoAoReativar,
  validarConvite,
} from "@/domain/equipe";
import { podeAcessar } from "@/domain/recorte";
import type { MembroEquipe } from "@/domain/tipos";
import { registrarAuditoria } from "@/server/auditoria";
import { enviarEmail } from "@/server/email";
import { montarEmailConvite } from "@/server/email-convite";
import { enderecoDoSistema, exigirMembroAtivo, type Ambiente } from "@/server/sessao";
import type { EstadoForm } from "../_componentes/formulario";

type Gestor = Ambiente & { membro: MembroEquipe; equipe: MembroEquipe[]; authIds: Map<string, string | null> };

/** Toda ação da equipe confere no servidor: sessão ativa e perfil gestor. */
async function exigirGestor(): Promise<Gestor | null> {
  const ctx = await exigirMembroAtivo();
  if (!ctx) return null;
  if (!podeAcessar(ctx.membro.role, "equipe")) {
    await registrarAuditoria(ctx.banco, { organizationId: ctx.org.id, actorId: ctx.membro.id, action: "acesso_negado", targetType: "equipe", outcome: `perfil ${ctx.membro.role}` });
    return null;
  }
  const { data, error } = await ctx.banco
    .from("staff_members")
    .select(`${COLUNAS.staff_members}, auth_user_id`)
    .eq("organization_id", ctx.org.id);
  if (error) return null;
  const linhas = (data ?? []) as unknown as Record<string, unknown>[];
  return {
    ...ctx,
    equipe: linhas.map(paraMembro),
    authIds: new Map(linhas.map((l) => [String(l.id), typeof l.auth_user_id === "string" ? l.auth_user_id : null])),
  };
}

const SEM_PERMISSAO: EstadoForm = { erro: "Você não tem permissão para isso." };

const ROTULO: Record<string, string> = { gestor: "Gestor", medico: "Médico", recepcao: "Recepção" };

/**
 * Entrega o link: por e-mail, se o envio estiver configurado; senão (ou se o
 * envio falhar), mostra o link na tela para o gestor mandar.
 */
async function entregarLink(g: Gestor, p: { staffId: string; nome: string; email: string; perfil: string; link: string }): Promise<EstadoForm> {
  if (g.config.email) {
    const conteudo = montarEmailConvite({ nome: p.nome, clinica: g.org.name, perfil: ROTULO[p.perfil] ?? p.perfil, link: p.link });
    const chaveUnica = `convite:${p.staffId}:${p.link.slice(-24)}`;
    const enviado = await enviarEmail(g.config.email, { para: p.email, assunto: conteudo.assunto, texto: conteudo.texto, html: conteudo.html, chaveUnica });
    if (enviado) return { ok: `Convite enviado por e-mail para ${p.email}.` };
    return { erro: "O e-mail não pôde ser enviado agora. Mande este link à pessoa.", link: p.link };
  }
  return { ok: "Convite criado.", link: p.link };
}

/** Gera o link de primeiro acesso (sem e-mail: o gestor copia e envia). */
async function gerarLink(g: Gestor, email: string): Promise<{ link: string; authUserId: string } | null> {
  const { data, error } = await g.banco.auth.admin.generateLink({ type: "magiclink", email });
  if (error || !data.user || !data.properties?.hashed_token) return null;
  const base = await enderecoDoSistema(g.config);
  const link = `${base}/auth/confirmar?token_hash=${encodeURIComponent(data.properties.hashed_token)}`;
  return { link, authUserId: data.user.id };
}

async function convitesNaUltimaHora(g: Gestor): Promise<number> {
  const desde = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await g.banco
    .from("audit_events")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", g.org.id)
    .in("action", ["convite", "convite_reenviado"])
    .gte("created_at", desde);
  return count ?? 0;
}

export async function convidar(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const g = await exigirGestor();
  if (!g) return SEM_PERMISSAO;
  const { data: medicos } = await g.banco.from("doctors").select(COLUNAS.doctors).eq("organization_id", g.org.id).is("deleted_at", null);
  const pedido = {
    nome: String(dados.get("nome") ?? ""),
    email: String(dados.get("email") ?? ""),
    perfil: String(dados.get("perfil") ?? ""),
    medicoId: String(dados.get("medico") ?? "") || null,
  };
  const erros = validarConvite(pedido, g.equipe, ((medicos ?? []) as Record<string, unknown>[]).map(paraMedico));
  if (erros.length > 0) return { erro: erros.join(" ") };
  if (!podeConvidarMais(await convitesNaUltimaHora(g))) return { erro: "Limite de 20 convites por hora atingido. Tente mais tarde." };

  const email = normalizarEmail(pedido.email);
  const gerado = await gerarLink(g, email);
  if (!gerado) return { erro: "Não foi possível gerar o link de acesso. Tente de novo." };
  if ([...g.authIds.values()].includes(gerado.authUserId)) return { erro: "Esse login já pertence a alguém da equipe." };

  const { data: novo, error } = await g.banco
    .from("staff_members")
    .insert({
      organization_id: g.org.id,
      auth_user_id: gerado.authUserId,
      full_name: pedido.nome.trim(),
      email,
      role: pedido.perfil,
      doctor_id: pedido.perfil === "medico" ? pedido.medicoId : null,
      status: "convidado",
    })
    .select("id")
    .single();
  if (error || !novo) return { erro: "Não foi possível salvar o convite. Tente de novo." };

  const resultado = await entregarLink(g, { staffId: novo.id, nome: pedido.nome.trim(), email, perfil: pedido.perfil, link: gerado.link });
  await registrarAuditoria(g.banco, { organizationId: g.org.id, actorId: g.membro.id, action: "convite", targetType: "staff_member", targetId: novo.id, outcome: `perfil ${pedido.perfil}; ${resultado.link ? "link mostrado na tela" : "enviado por e-mail"}` });
  revalidatePath("/equipe");
  return resultado;
}

function alvo(g: Gestor, dados: FormData): MembroEquipe | null {
  const id = String(dados.get("id") ?? "");
  return g.equipe.find((m) => m.id === id) ?? null;
}

export async function reenviarConvite(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const g = await exigirGestor();
  if (!g) return SEM_PERMISSAO;
  const pessoa = alvo(g, dados);
  if (!pessoa || pessoa.status !== "convidado") return { erro: "Só dá para reenviar o link de quem ainda está como convidado." };
  if (!podeConvidarMais(await convitesNaUltimaHora(g))) return { erro: "Limite de 20 convites por hora atingido. Tente mais tarde." };
  const gerado = await gerarLink(g, normalizarEmail(pessoa.email));
  if (!gerado || gerado.authUserId !== g.authIds.get(pessoa.id)) return { erro: "Não foi possível gerar um novo link." };
  const resultado = await entregarLink(g, { staffId: pessoa.id, nome: pessoa.full_name, email: normalizarEmail(pessoa.email), perfil: pessoa.role, link: gerado.link });
  await registrarAuditoria(g.banco, { organizationId: g.org.id, actorId: g.membro.id, action: "convite_reenviado", targetType: "staff_member", targetId: pessoa.id, outcome: resultado.link ? "link mostrado na tela" : "enviado por e-mail" });
  return resultado;
}

export async function suspender(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const g = await exigirGestor();
  if (!g) return SEM_PERMISSAO;
  const pessoa = alvo(g, dados);
  if (!pessoa) return { erro: "Pessoa não encontrada." };
  const motivo = podeSuspender(g.membro, pessoa, g.equipe);
  if (motivo) return { erro: motivo };

  const { error } = await g.banco
    .from("staff_members")
    .update({ status: "suspenso", updated_at: new Date().toISOString() })
    .eq("id", pessoa.id)
    .eq("organization_id", g.org.id);
  if (error) return { erro: "Não foi possível suspender. Tente de novo." };
  // Derruba a sessão: o login fica bloqueado e a próxima tela já nega o acesso.
  const authId = g.authIds.get(pessoa.id);
  if (authId) await g.banco.auth.admin.updateUserById(authId, { ban_duration: "876000h" });
  await registrarAuditoria(g.banco, { organizationId: g.org.id, actorId: g.membro.id, action: "suspensao", targetType: "staff_member", targetId: pessoa.id, outcome: `antes: ${pessoa.status}` });
  revalidatePath("/equipe");
  return { ok: "Acesso suspenso." };
}

export async function reativar(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const g = await exigirGestor();
  if (!g) return SEM_PERMISSAO;
  const pessoa = alvo(g, dados);
  if (!pessoa || pessoa.status !== "suspenso") return { erro: "Só dá para reativar um acesso suspenso." };
  const authId = g.authIds.get(pessoa.id);
  let jaEntrou = false;
  if (authId) {
    const { data } = await g.banco.auth.admin.updateUserById(authId, { ban_duration: "none" });
    jaEntrou = data.user?.app_metadata?.crm_senha_definida === true;
  }
  const nova = situacaoAoReativar(jaEntrou);
  const { error } = await g.banco
    .from("staff_members")
    .update({ status: nova, updated_at: new Date().toISOString() })
    .eq("id", pessoa.id)
    .eq("organization_id", g.org.id);
  if (error) return { erro: "Não foi possível reativar. Tente de novo." };
  await registrarAuditoria(g.banco, { organizationId: g.org.id, actorId: g.membro.id, action: "reativacao", targetType: "staff_member", targetId: pessoa.id, outcome: `agora: ${nova}` });
  revalidatePath("/equipe");
  return { ok: nova === "ativo" ? "Acesso reativado." : "Acesso reativado como convidado: use o botão Reenviar convite." };
}

export async function mudarPerfil(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const g = await exigirGestor();
  if (!g) return SEM_PERMISSAO;
  const pessoa = alvo(g, dados);
  if (!pessoa) return { erro: "Pessoa não encontrada." };
  const novo = String(dados.get("perfil") ?? "");
  const motivo = podeMudarPerfil(g.membro, pessoa, novo, g.equipe);
  if (motivo || !ehPerfil(novo)) return { erro: motivo ?? "Perfil inválido." };

  let doctorId: string | null = null;
  if (novo === "medico") {
    doctorId = String(dados.get("medico") ?? "") || null;
    const { data: medico } = await g.banco.from("doctors").select("id").eq("organization_id", g.org.id).eq("id", doctorId ?? "").is("deleted_at", null).maybeSingle();
    if (!medico) return { erro: "Para o perfil médico, escolha qual médico é." };
  }
  const { error } = await g.banco
    .from("staff_members")
    .update({ role: novo, doctor_id: doctorId, updated_at: new Date().toISOString() })
    .eq("id", pessoa.id)
    .eq("organization_id", g.org.id);
  if (error) return { erro: "Não foi possível mudar o perfil. Tente de novo." };
  await registrarAuditoria(g.banco, { organizationId: g.org.id, actorId: g.membro.id, action: "mudanca_perfil", targetType: "staff_member", targetId: pessoa.id, outcome: `${pessoa.role} para ${novo}` });
  revalidatePath("/equipe");
  return { ok: "Perfil alterado." };
}

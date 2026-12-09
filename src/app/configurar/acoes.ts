"use server";

import { timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import { emailValido, normalizarEmail, validarSenha } from "@/domain/equipe";
import { estaBloqueado, registrarFalha, type RegistroTentativas } from "@/domain/limite";
import { registrarAuditoria } from "@/server/auditoria";
import { carregarAmbiente, hashDoIdentificador } from "@/server/sessao";
import { existeGestor } from "@/server/primeiro-gestor";
import { clienteSessao } from "@/server/supabase";
import type { EstadoForm } from "../_componentes/formulario";

function codigoConfere(digitado: string, esperado: string): boolean {
  const a = Buffer.from(digitado);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Cria o acesso do primeiro gestor. Exige o código do .env
 * (PRIMEIRO_GESTOR_CODIGO) e se desliga quando já existe um gestor.
 */
export async function criarPrimeiroGestor(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const amb = await carregarAmbiente();
  const codigoEsperado = amb?.config.codigoPrimeiroGestor;
  if (!amb || !codigoEsperado) return { erro: "Esta página não está disponível." };
  const { config, banco, org } = amb;
  if (await existeGestor(banco, org.id)) return { erro: "Esta página já foi usada e está desligada." };

  // Limite de tentativas também para o código.
  const chave = hashDoIdentificador(config, "configurar");
  const agora = new Date();
  const { data: reg } = await banco.from("auth_rate_limits").select("attempts, window_start").eq("key_hash", chave).maybeSingle();
  if (estaBloqueado(reg as RegistroTentativas | null, agora)) return { erro: "Muitas tentativas. Espere 15 minutos." };
  if (!codigoConfere(String(dados.get("codigo") ?? ""), codigoEsperado)) {
    const { registro, acabouDeBloquear } = registrarFalha(reg as RegistroTentativas | null, agora);
    await banco.from("auth_rate_limits").upsert({ key_hash: chave, ...registro });
    if (acabouDeBloquear) {
      await registrarAuditoria(banco, { organizationId: org.id, actorId: null, action: "login_bloqueado", targetType: "primeiro_gestor", outcome: "5 códigos errados em 15 minutos" });
    }
    return { erro: "Código incorreto." };
  }

  const nome = String(dados.get("nome") ?? "").trim();
  const email = normalizarEmail(String(dados.get("email") ?? ""));
  const senha = String(dados.get("senha") ?? "");
  if (nome.length < 2) return { erro: "Informe o seu nome." };
  if (!emailValido(email)) return { erro: "Informe um e-mail válido." };
  const problema = validarSenha(senha, String(dados.get("confirmacao") ?? ""));
  if (problema) return { erro: problema };

  // Cria o login (ou encontra o que já existe com este e-mail) e define a senha.
  const { data: link, error: erroLink } = await banco.auth.admin.generateLink({ type: "magiclink", email });
  if (erroLink || !link.user) return { erro: "Não foi possível criar o login. Tente de novo." };
  const { error: erroSenha } = await banco.auth.admin.updateUserById(link.user.id, {
    password: senha,
    email_confirm: true,
    app_metadata: { ...link.user.app_metadata, crm_senha_definida: true },
  });
  if (erroSenha) return { erro: "Não foi possível salvar a senha. Tente outra senha." };

  const { data: membro, error: erroEquipe } = await banco
    .from("staff_members")
    .insert({ organization_id: org.id, auth_user_id: link.user.id, full_name: nome, email, role: "gestor", status: "ativo" })
    .select("id")
    .single();
  if (erroEquipe || !membro) return { erro: "Não foi possível criar o seu cadastro na equipe." };

  await registrarAuditoria(banco, { organizationId: org.id, actorId: membro.id, action: "primeiro_gestor", targetType: "staff_member", targetId: membro.id, outcome: "acesso de gestor criado" });
  await banco.from("auth_rate_limits").upsert({ key_hash: chave, attempts: 0, window_start: agora.toISOString() });

  const sessao = await clienteSessao(config);
  await sessao.auth.signInWithPassword({ email, password: senha });
  redirect("/");
}

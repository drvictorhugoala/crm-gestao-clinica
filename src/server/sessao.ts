import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { COLUNAS, COLUNAS_ORGANIZACAO, paraMembro, paraOrganizacao } from "@/data/linhas";
import type { MembroEquipe, Organizacao } from "@/domain/tipos";
import { lerConfiguracao, type Configuracao } from "./config";
import { clienteServico, clienteSessao, type ClienteServico } from "./supabase";

export type { Organizacao };

/** Organização configurada no .env (CRM_ORGANIZACAO_SLUG). */
export async function buscarOrganizacao(banco: ClienteServico, config: Configuracao): Promise<Organizacao | null> {
  const { data, error } = await banco
    .from("organizations")
    .select(COLUNAS_ORGANIZACAO)
    .eq("slug", config.organizacao)
    .maybeSingle();
  if (error) throw new Error(`Falha ao ler a organização (código ${error.code ?? "desconhecido"}).`);
  return data ? paraOrganizacao(data as unknown as Record<string, unknown>) : null;
}

/**
 * Quem está usando, a partir da sessão verificada (getClaims) e do cadastro
 * da equipe. O perfil vem SEMPRE de staff_members, nunca do navegador.
 * Devolve o membro mesmo que não esteja ativo: quem decide é o chamador.
 */
export async function membroDaSessao(
  config: Configuracao,
  banco: ClienteServico,
  org: Organizacao,
): Promise<MembroEquipe | null> {
  const sessao = await clienteSessao(config);
  const { data } = await sessao.auth.getClaims();
  const usuario = typeof data?.claims?.sub === "string" ? data.claims.sub : null;
  if (!usuario) return null;
  const { data: linha, error } = await banco
    .from("staff_members")
    .select(COLUNAS.staff_members)
    .eq("organization_id", org.id)
    .eq("auth_user_id", usuario)
    .maybeSingle();
  if (error) throw new Error(`Falha ao ler a equipe (código ${error.code ?? "desconhecido"}).`);
  return linha ? paraMembro(linha as unknown as Record<string, unknown>) : null;
}

export interface Ambiente {
  config: Configuracao;
  banco: ClienteServico;
  org: Organizacao;
}

/** Configuração completa + organização encontrada. Senão, nulo (acesso negado). */
export async function carregarAmbiente(): Promise<Ambiente | null> {
  const config = lerConfiguracao(process.env);
  if (!config) return null;
  const banco = clienteServico(config);
  const org = await buscarOrganizacao(banco, config);
  return org ? { config, banco, org } : null;
}

/** Para as ações: ambiente + membro ATIVO da sessão. */
export async function exigirMembroAtivo(): Promise<(Ambiente & { membro: MembroEquipe }) | null> {
  const amb = await carregarAmbiente();
  if (!amb) return null;
  const membro = await membroDaSessao(amb.config, amb.banco, amb.org);
  if (!membro || membro.status !== "ativo") return null;
  return { ...amb, membro };
}

/**
 * Código embaralhado de um identificador (e-mail), para o limite de
 * tentativas. O e-mail em si nunca é guardado.
 */
export function hashDoIdentificador(config: Configuracao, identificador: string): string {
  return createHmac("sha256", config.chaveSecreta).update(`crm-login:${identificador}`).digest("hex");
}

/** Endereço do sistema: APP_URL, ou o endereço deste pedido. */
export async function enderecoDoSistema(config: Configuracao): Promise<string> {
  if (config.appUrl) return config.appUrl;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const protocolo = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocolo}://${host}`;
}

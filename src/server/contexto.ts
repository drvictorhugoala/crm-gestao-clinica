import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { repositorioDoBanco } from "@/data";
import { recortarPorPerfil, type DadosRecortados } from "@/domain/recorte";
import type { MembroEquipe } from "@/domain/tipos";
import { carregarAmbiente, membroDaSessao } from "./sessao";

export type MotivoSemAcesso = "configuracao" | "login";

export interface Contexto {
  agora: Date;
  fuso: string;
  /** Quem está usando, só se o acesso estiver ativo. Nulo = ninguém autorizado. */
  membro: MembroEquipe | null;
  motivoSemAcesso: MotivoSemAcesso | null;
  dados: DadosRecortados;
}

function semDados(nome = "", fuso = "America/Sao_Paulo"): DadosRecortados {
  return {
    organizacao: { id: "", name: nome, timezone: fuso, identity_mode: "desligada", default_area_code: "" },
    equipe: [], pessoas: [], medicos: [], salas: [], pacientes: [], eventos: [],
    etapas: [], cards: [], consultas: [], tarefas: [],
  };
}

/**
 * Ponto único de leitura das telas: descobre quem está usando pela sessão,
 * carrega os dados e aplica o recorte por perfil, tudo no servidor.
 * Sem configuração completa ou sem login ativo, nenhum dado sai daqui.
 */
export async function carregarContexto(): Promise<Contexto> {
  await cookies();
  await io(); // "agora" é lido a cada pedido, nunca guardado na página pronta
  const agora = new Date();

  const amb = await carregarAmbiente();
  if (!amb) return { agora, fuso: "America/Sao_Paulo", membro: null, motivoSemAcesso: "configuracao", dados: semDados() };

  const membro = await membroDaSessao(amb.config, amb.banco, amb.org);
  if (!membro || membro.status !== "ativo") {
    return { agora, fuso: amb.org.timezone, membro: null, motivoSemAcesso: "login", dados: semDados(amb.org.name, amb.org.timezone) };
  }

  const todos = await repositorioDoBanco(amb.config).carregarDados(agora);
  return {
    agora,
    fuso: todos.organizacao.timezone,
    membro,
    motivoSemAcesso: null,
    dados: recortarPorPerfil(todos, membro),
  };
}

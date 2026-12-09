import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { repositorio } from "@/data";
import { recortarPorPerfil, type DadosRecortados } from "@/domain/recorte";
import type { MembroEquipe } from "@/domain/tipos";

/** Cookie do seletor de perfil. Só tem efeito em desenvolvimento. */
export const COOKIE_PESSOA_DEV = "crm-dev-pessoa";

export function seletorDePerfilLigado(): boolean {
  return process.env.NODE_ENV === "development";
}

export interface Contexto {
  agora: Date;
  fuso: string;
  /** Quem está usando. Nulo = ninguém autorizado. */
  membro: MembroEquipe | null;
  /** Lista para o seletor de perfil (vazia fora do desenvolvimento). */
  pessoasDoSeletor: Pick<MembroEquipe, "id" | "full_name" | "role" | "status">[];
  /** Quem está escolhido no seletor, mesmo que o acesso não esteja ativo. */
  escolhidaNoSeletor: string | null;
  dados: DadosRecortados;
}

/**
 * Ponto único de leitura das telas: carrega os dados, descobre quem está
 * usando e aplica o recorte por perfil, tudo no servidor.
 * Sem login (até a Etapa 4), fora do desenvolvimento ninguém recebe dados.
 */
export async function carregarContexto(): Promise<Contexto> {
  const loja = await cookies();
  await io(); // "agora" é lido a cada pedido, nunca guardado na página pronta
  const agora = new Date();
  const todos = await repositorio.carregarDados(agora);

  let membro: MembroEquipe | null = null;
  let escolhidaNoSeletor: string | null = null;
  if (seletorDePerfilLigado()) {
    escolhidaNoSeletor = loja.get(COOKIE_PESSOA_DEV)?.value ?? pessoaPadraoDev(todos.equipe);
    membro = todos.equipe.find((m) => m.id === escolhidaNoSeletor) ?? null;
  }

  const dados = recortarPorPerfil(todos, membro);
  const ativo = membro && membro.status === "ativo" ? membro : null;

  return {
    agora,
    fuso: todos.organizacao.timezone,
    membro: ativo,
    pessoasDoSeletor: seletorDePerfilLigado()
      ? todos.equipe.map(({ id, full_name, role, status }) => ({ id, full_name, role, status }))
      : [],
    escolhidaNoSeletor,
    dados,
  };
}

/** No desenvolvimento, sem escolha no seletor, entra o primeiro gestor ativo. */
function pessoaPadraoDev(equipe: MembroEquipe[]): string | null {
  return equipe.find((m) => m.role === "gestor" && m.status === "ativo")?.id ?? null;
}

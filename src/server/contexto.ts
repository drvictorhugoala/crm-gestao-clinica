import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { repositorio } from "@/data";
import { recortarPorPerfil, type DadosRecortados } from "@/domain/recorte";
import type { MembroEquipe } from "@/domain/tipos";

/** Cookie do seletor de perfil. Só tem efeito em desenvolvimento. */
export const COOKIE_PESSOA_DEV = "crm-dev-pessoa";
const PESSOA_PADRAO_DEV = "eq-paulo";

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
  if (seletorDePerfilLigado()) {
    const id = loja.get(COOKIE_PESSOA_DEV)?.value ?? PESSOA_PADRAO_DEV;
    membro = todos.equipe.find((m) => m.id === id) ?? null;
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
    dados,
  };
}

/** Para o seletor mostrar quem está escolhido, mesmo que o acesso não esteja ativo. */
export async function pessoaEscolhidaNoSeletor(): Promise<string | null> {
  if (!seletorDePerfilLigado()) return null;
  return (await cookies()).get(COOKIE_PESSOA_DEV)?.value ?? PESSOA_PADRAO_DEV;
}

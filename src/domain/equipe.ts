/**
 * Regras da equipe: convites, perfis e situações de acesso. Funções puras.
 */
import type { MembroEquipe, Perfil, SituacaoAcesso } from "./tipos";

export const PERFIS: Perfil[] = ["gestor", "medico", "recepcao"];
export const MAX_CONVITES_POR_HORA = 20;
export const SENHA_MINIMA = 10;

export function ehPerfil(v: unknown): v is Perfil {
  return typeof v === "string" && (PERFIS as string[]).includes(v);
}

/** E-mail sempre em minúsculas e sem espaços nas pontas. */
export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function emailValido(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export interface PedidoConvite {
  nome: string;
  email: string;
  perfil: string;
  medicoId: string | null;
}

/** Devolve a lista de problemas (vazia = convite pode seguir). */
export function validarConvite(p: PedidoConvite, equipe: MembroEquipe[], medicos: { id: string }[]): string[] {
  const erros: string[] = [];
  const email = normalizarEmail(p.email);
  if (p.nome.trim().length < 2) erros.push("Informe o nome.");
  if (!emailValido(email)) erros.push("Informe um e-mail válido.");
  if (!ehPerfil(p.perfil)) erros.push("Escolha o perfil.");
  if (p.perfil === "medico" && (!p.medicoId || !medicos.some((m) => m.id === p.medicoId))) {
    erros.push("Para o perfil médico, escolha qual médico é.");
  }
  if (equipe.some((m) => normalizarEmail(m.email) === email)) erros.push("Esse e-mail já está na equipe.");
  return erros;
}

export function podeConvidarMais(convitesNaUltimaHora: number): boolean {
  return convitesNaUltimaHora < MAX_CONVITES_POR_HORA;
}

/** Quantos gestores ativos sobram se esta pessoa deixar de ser gestora ativa. */
function gestoresAtivosSem(equipe: MembroEquipe[], alvoId: string): number {
  return equipe.filter((m) => m.id !== alvoId && m.role === "gestor" && m.status === "ativo").length;
}

/** Suspender: nunca a si mesmo, nunca o último gestor ativo. */
export function podeSuspender(quem: MembroEquipe, alvo: MembroEquipe, equipe: MembroEquipe[]): string | null {
  if (quem.id === alvo.id) return "Você não pode suspender o seu próprio acesso.";
  if (alvo.status === "suspenso") return "Esse acesso já está suspenso.";
  if (alvo.role === "gestor" && alvo.status === "ativo" && gestoresAtivosSem(equipe, alvo.id) === 0) {
    return "A clínica precisa de pelo menos um gestor ativo.";
  }
  return null;
}

/** Reativar volta para ativo se a pessoa já criou a senha; senão, para convidado. */
export function situacaoAoReativar(jaEntrou: boolean): SituacaoAcesso {
  return jaEntrou ? "ativo" : "convidado";
}

/** Mudar perfil: nunca o próprio, nunca tirar o último gestor ativo. */
export function podeMudarPerfil(quem: MembroEquipe, alvo: MembroEquipe, novo: string, equipe: MembroEquipe[]): string | null {
  if (!ehPerfil(novo)) return "Perfil inválido.";
  if (quem.id === alvo.id) return "Você não pode mudar o seu próprio perfil.";
  if (alvo.role === novo) return "Esse já é o perfil atual.";
  if (alvo.role === "gestor" && alvo.status === "ativo" && gestoresAtivosSem(equipe, alvo.id) === 0) {
    return "A clínica precisa de pelo menos um gestor ativo.";
  }
  return null;
}

export function validarSenha(senha: string, confirmacao: string): string | null {
  if (senha.length < SENHA_MINIMA) return `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.`;
  if (senha !== confirmacao) return "As duas senhas não são iguais.";
  return null;
}

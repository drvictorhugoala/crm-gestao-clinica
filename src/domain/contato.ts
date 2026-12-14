/**
 * Validação dos dados de contato digitados na tela (novo contato e edição).
 * Função pura: só confere e normaliza; quem grava é o servidor.
 */
import { emailValido, normalizarEmail } from "./equipe";
import { normalizarTelefone } from "./telefone";

export const NOME_MAXIMO = 120;
export const RESUMO_CONTATO_MAXIMO = 200;
export const TIPOS_DE_CONTATO = ["Ligação", "Mensagem", "Recado"] as const;

export interface ContatoDigitado {
  nome: string;
  telefone: string;
  email: string;
  forma: string;
}

export interface ContatoValido {
  full_name: string;
  phone_e164: string | null;
  email_key: string | null;
  payer: string;
}

export function validarContato(c: ContatoDigitado, dddPadrao: string): { ok: true; contato: ContatoValido } | { ok: false; erro: string } {
  const nome = c.nome.trim().replace(/\s+/g, " ");
  if (!nome) return { ok: false, erro: "Escreva o nome." };
  if (nome.length > NOME_MAXIMO) return { ok: false, erro: `O nome pode ter até ${NOME_MAXIMO} letras.` };

  let phone: string | null = null;
  const tel = normalizarTelefone(c.telefone, dddPadrao);
  if (tel.ok) phone = tel.e164;
  else if (tel.motivo === "invalido") return { ok: false, erro: "Não consegui ler o telefone. Confira o DDD e o número." };

  let email: string | null = null;
  if (c.email.trim()) {
    email = normalizarEmail(c.email);
    if (!emailValido(email)) return { ok: false, erro: "O e-mail parece incompleto." };
  }

  const forma = c.forma.trim().replace(/\s+/g, " ") || "Particular";
  if (forma.length > 60) return { ok: false, erro: "A forma de atendimento pode ter até 60 letras." };

  return { ok: true, contato: { full_name: nome, phone_e164: phone, email_key: email, payer: forma } };
}

/** Texto do registro de contato na linha do tempo. */
export function textoDoContato(tipo: string, resumo: string): { ok: true; texto: string } | { ok: false; erro: string } {
  if (!(TIPOS_DE_CONTATO as readonly string[]).includes(tipo)) return { ok: false, erro: "Escolha o tipo de contato." };
  const r = resumo.trim().replace(/\s+/g, " ");
  if (r.length > RESUMO_CONTATO_MAXIMO) return { ok: false, erro: `O resumo pode ter até ${RESUMO_CONTATO_MAXIMO} letras.` };
  return { ok: true, texto: r ? `${tipo}: ${r}` : tipo };
}

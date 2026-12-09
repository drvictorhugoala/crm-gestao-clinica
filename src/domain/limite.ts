/**
 * Limite de tentativas de login: 5 em 15 minutos (guia, Etapa 4).
 * Função pura: recebe o registro guardado e devolve o novo registro.
 */
export const MAX_TENTATIVAS = 5;
export const JANELA_MINUTOS = 15;

export interface RegistroTentativas {
  attempts: number;
  window_start: string;
}

/** Se a janela já passou, o contador recomeça. */
function registroValido(reg: RegistroTentativas | null, agora: Date): RegistroTentativas | null {
  if (!reg) return null;
  const inicio = new Date(reg.window_start).getTime();
  if (Number.isNaN(inicio) || agora.getTime() - inicio >= JANELA_MINUTOS * 60_000) return null;
  return reg;
}

/** Já está bloqueado antes de tentar? */
export function estaBloqueado(reg: RegistroTentativas | null, agora: Date): boolean {
  const valido = registroValido(reg, agora);
  return valido !== null && valido.attempts >= MAX_TENTATIVAS;
}

/**
 * Conta uma tentativa errada. Devolve o novo registro e se ela foi a que
 * causou o bloqueio (para registrar na auditoria uma vez só).
 */
export function registrarFalha(
  reg: RegistroTentativas | null,
  agora: Date,
): { registro: RegistroTentativas; acabouDeBloquear: boolean } {
  const valido = registroValido(reg, agora);
  const registro = valido
    ? { attempts: valido.attempts + 1, window_start: valido.window_start }
    : { attempts: 1, window_start: agora.toISOString() };
  return { registro, acabouDeBloquear: registro.attempts === MAX_TENTATIVAS };
}

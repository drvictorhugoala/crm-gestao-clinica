/**
 * Só para exibir na tela. A função única de normalização e das variantes do
 * nono dígito (regra 4) chega na Etapa 5.
 */
export function formatarTelefone(e164: string | null): string {
  if (!e164) return "sem registro";
  const m = /^\+55(\d{2})(\d{4,5})(\d{4})$/.exec(e164);
  if (!m) return e164;
  return `+55 ${m[1]} ${m[2]}-${m[3]}`;
}

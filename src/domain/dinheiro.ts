/**
 * Exemplo de função pura (Etapa 1).
 *
 * Regra 3 do projeto: valores em centavos, números inteiros.
 * Esta função só formata para leitura na tela; não faz conta.
 */
export function formatarCentavos(centavos: number): string {
  if (!Number.isSafeInteger(centavos)) {
    throw new Error("Valor em centavos precisa ser um número inteiro.");
  }
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(centavos / 100);
}

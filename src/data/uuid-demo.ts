import { createHash } from "node:crypto";

/**
 * Identificador fixo (formato uuid) para um registro de DEMONSTRAÇÃO.
 * A mesma chave sempre gera o mesmo identificador, por isso a carga de
 * demonstração pode rodar várias vezes sem duplicar nada.
 */
export function uuidDemo(chave: string): string {
  const h = createHash("md5").update(`crm-demo:${chave}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

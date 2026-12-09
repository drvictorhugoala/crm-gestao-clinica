/**
 * Decide de onde vêm os dados: do banco (Supabase) ou do conjunto fictício.
 * Só usa o banco quando as três variáveis estão preenchidas no .env.
 * Faltando qualquer uma, volta para os dados fictícios: nada quebra.
 */
export type Fonte =
  | { tipo: "banco"; url: string; chaveSecreta: string; organizacao: string }
  | { tipo: "ficticio" };

export function escolherFonte(env: Record<string, string | undefined>): Fonte {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const chaveSecreta = env.SUPABASE_SECRET_KEY?.trim();
  const organizacao = env.CRM_ORGANIZACAO_SLUG?.trim();
  if (url && chaveSecreta && organizacao) {
    return { tipo: "banco", url, chaveSecreta, organizacao };
  }
  return { tipo: "ficticio" };
}

/**
 * Configuração do sistema, lida das variáveis de ambiente (.env).
 * Sem qualquer uma das obrigatórias, o sistema nega o acesso a todos.
 * Arquivo puro (sem acesso a nada externo) para poder ser testado.
 */
export interface Configuracao {
  url: string;
  chavePublicavel: string;
  chaveSecreta: string;
  organizacao: string;
  /** Endereço do sistema para os links de convite. Opcional: sem ele, usa o endereço do pedido. */
  appUrl: string | null;
  /** Código da página de uso único que cria o primeiro gestor. */
  codigoPrimeiroGestor: string | null;
  /** Envio de e-mail (Resend). Sem as duas variáveis, o convite mostra o link na tela. */
  email: { chave: string; remetente: string } | null;
}

export function lerConfiguracao(env: Record<string, string | undefined>): Configuracao | null {
  const v = (nome: string) => env[nome]?.trim() || null;
  const url = v("NEXT_PUBLIC_SUPABASE_URL");
  const chavePublicavel = v("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  const chaveSecreta = v("SUPABASE_SECRET_KEY");
  const organizacao = v("CRM_ORGANIZACAO_SLUG");
  if (!url || !chavePublicavel || !chaveSecreta || !organizacao) return null;
  return {
    url,
    chavePublicavel,
    chaveSecreta,
    organizacao,
    appUrl: v("APP_URL")?.replace(/\/+$/, "") ?? null,
    codigoPrimeiroGestor: v("PRIMEIRO_GESTOR_CODIGO"),
    email: v("EMAIL_API_KEY") && v("EMAIL_FROM") ? { chave: v("EMAIL_API_KEY")!, remetente: v("EMAIL_FROM")! } : null,
  };
}

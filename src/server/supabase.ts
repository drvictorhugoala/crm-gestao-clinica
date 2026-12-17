import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Configuracao } from "./config";

/**
 * Cliente com a chave secreta: só no servidor. Lê e grava as tabelas da
 * gaveta "crm" e administra os logins (convites, suspensão).
 */
export function clienteServico(config: Configuracao) {
  return createClient(config.url, config.chaveSecreta, {
    db: { schema: "crm" },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
export type ClienteServico = ReturnType<typeof clienteServico>;

/**
 * Cliente da sessão de quem está usando (chave publicável + cookies).
 * Serve só para o login: não lê tabelas do CRM.
 */
export async function clienteSessao(config: Configuracao) {
  const loja = await cookies();
  return createServerClient(config.url, config.chavePublicavel, {
    cookies: {
      getAll() {
        return loja.getAll();
      },
      setAll(cookiesParaGravar) {
        try {
          for (const { name, value, options } of cookiesParaGravar) loja.set(name, value, options);
        } catch {
          // Chamado de uma tela (componente do servidor): o proxy renova a sessão.
        }
      },
    },
  });
}

"use server";

import { redirect } from "next/navigation";
import { lerConfiguracao } from "@/server/config";
import { clienteSessao } from "@/server/supabase";

/** Sair: encerra a sessão neste navegador. */
export async function sair() {
  const config = lerConfiguracao(process.env);
  if (config) {
    const sessao = await clienteSessao(config);
    await sessao.auth.signOut({ scope: "local" });
  }
  redirect("/entrar");
}

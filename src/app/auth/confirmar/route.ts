import { NextResponse, type NextRequest } from "next/server";
import { lerConfiguracao } from "@/server/config";
import { clienteSessao } from "@/server/supabase";

/**
 * Link de primeiro acesso: troca o código do link por uma sessão e leva para
 * a criação da senha. O código sai do endereço logo em seguida.
 */
export async function GET(pedido: NextRequest) {
  const destino = pedido.nextUrl.clone();
  destino.search = "";
  const tokenHash = pedido.nextUrl.searchParams.get("token_hash");
  const config = lerConfiguracao(process.env);

  if (config && tokenHash) {
    const sessao = await clienteSessao(config);
    const { error } = await sessao.auth.verifyOtp({ type: "email", token_hash: tokenHash });
    if (!error) {
      destino.pathname = "/definir-senha";
      return NextResponse.redirect(destino);
    }
  }
  destino.pathname = "/entrar";
  destino.searchParams.set("link", "invalido");
  return NextResponse.redirect(destino);
}

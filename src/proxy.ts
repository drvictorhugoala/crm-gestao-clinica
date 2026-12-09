import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Renova a sessão de login a cada navegação (padrão do Supabase para
 * Next.js). Não decide permissão: isso é feito no servidor, em cada tela.
 */
export async function proxy(pedido: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  let resposta = NextResponse.next({ request: pedido });
  if (!url || !chave) return resposta;

  const supabase = createServerClient(url, chave, {
    cookies: {
      getAll() {
        return pedido.cookies.getAll();
      },
      setAll(cookiesParaGravar, cabecalhos) {
        for (const { name, value } of cookiesParaGravar) pedido.cookies.set(name, value);
        resposta = NextResponse.next({ request: pedido });
        for (const { name, value, options } of cookiesParaGravar) resposta.cookies.set(name, value, options);
        for (const [k, v] of Object.entries(cabecalhos)) resposta.headers.set(k, v);
      },
    },
  });
  // Não colocar nada entre a criação do cliente e esta linha (orientação do Supabase).
  await supabase.auth.getClaims();
  return resposta;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|marca/|icon.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};

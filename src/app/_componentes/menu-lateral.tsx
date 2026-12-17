import { podeAcessar } from "@/domain/recorte";
import { carregarContexto } from "@/server/contexto";
import { MENU_NUCLEO, MODULOS_OPCIONAIS } from "./menu";
import { Navegacao } from "./navegacao";

/** Menu decidido no servidor a partir do perfil. */
export async function Menu() {
  const { membro } = await carregarContexto();
  const perfil = membro?.role ?? null;
  if (!perfil) return null;
  const nucleo = MENU_NUCLEO.filter((i) => podeAcessar(perfil, i.area));
  const opcionais = MODULOS_OPCIONAIS.filter((m) => podeAcessar(perfil, m.area)).map((m) => ({
    href: `/modulos/${m.slug}`,
    rotulo: m.rotulo,
    extra: "em breve",
  }));
  return <Navegacao nucleo={nucleo} opcionais={opcionais} />;
}

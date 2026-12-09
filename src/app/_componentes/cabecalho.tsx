import { sair } from "../acoes-sessao";
import { carregarContexto } from "@/server/contexto";
import { ROTULO_PERFIL } from "./rotulos";

export async function Cabecalho() {
  const ctx = await carregarContexto();
  return (
    <>
      <p className="mr-auto text-sm font-medium text-marca-azul">{ctx.dados.organizacao.name}</p>
      {ctx.membro ? (
        <>
          <p className="text-sm text-marca-azul">
            {ctx.membro.full_name} <span className="text-marca-azul-medio">· {ROTULO_PERFIL[ctx.membro.role]}</span>
          </p>
          <form action={sair}>
            <button type="submit" className="rounded-lg px-3 py-1.5 text-sm font-medium text-marca-azul ring-1 ring-marca-azul/20 hover:bg-marca-offwhite">
              Sair
            </button>
          </form>
        </>
      ) : null}
    </>
  );
}

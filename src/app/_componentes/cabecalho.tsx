import { carregarContexto } from "@/server/contexto";
import { ROTULO_PERFIL } from "./rotulos";
import { SeletorPerfil } from "./seletor-perfil";

export async function Cabecalho() {
  const ctx = await carregarContexto();
  return (
    <>
      <p className="mr-auto text-sm font-medium text-marca-azul">{ctx.dados.organizacao.name}</p>
      {ctx.pessoasDoSeletor.length > 0 ? <SeletorPerfil pessoas={ctx.pessoasDoSeletor} atual={ctx.escolhidaNoSeletor} /> : null}
      {ctx.membro ? (
        <p className="text-sm text-marca-azul">
          {ctx.membro.full_name} <span className="text-marca-azul-medio">· {ROTULO_PERFIL[ctx.membro.role]}</span>
        </p>
      ) : null}
    </>
  );
}

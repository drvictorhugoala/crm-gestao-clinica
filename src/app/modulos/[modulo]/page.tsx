import { Suspense } from "react";
import Carregando from "../../_componentes/carregando";
import { notFound } from "next/navigation";
import { podeAcessar } from "@/domain/recorte";
import { carregarContexto } from "@/server/contexto";
import { MODULOS_OPCIONAIS } from "../../_componentes/menu";
import { AcessoIndisponivel, Cartao, Titulo } from "../../_componentes/ui";

async function ModuloOpcionalConteudo({ params }: PageProps<"/modulos/[modulo]">) {
  const { membro, pessoasDoSeletor } = await carregarContexto();
  if (!membro) return <AcessoIndisponivel emTeste={pessoasDoSeletor.length > 0} />;
  const { modulo } = await params;
  const item = MODULOS_OPCIONAIS.find((m) => m.slug === modulo);
  if (!item || !podeAcessar(membro?.role, item.area)) notFound();

  return (
    <div>
      <Titulo titulo={item.rotulo} descricao="Módulo opcional, ainda não construído." />
      <Cartao>
        <p className="text-sm text-marca-azul-medio">{item.descricao}</p>
        <p className="mt-3 text-sm text-marca-azul-medio">
          Se este módulo entrar na sua clínica, ele é construído na Etapa {item.etapa}. A decisão de quais opcionais
          entram ainda está em aberto.
        </p>
      </Cartao>
    </div>
  );
}

export default function ModuloOpcional(props: PageProps<"/modulos/[modulo]">) {
  return (
    <Suspense fallback={<Carregando />}>
      <ModuloOpcionalConteudo {...props} />
    </Suspense>
  );
}

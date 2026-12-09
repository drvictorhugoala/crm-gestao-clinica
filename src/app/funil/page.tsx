import { Suspense } from "react";
import Carregando from "../_componentes/carregando";
import Link from "next/link";
import { horasEntre } from "@/domain/datas";
import { estaAtrasado } from "@/domain/funil";
import { carregarContexto } from "@/server/contexto";
import { mapasDeNomes } from "../_componentes/nomes";
import { AcessoIndisponivel, BotaoFuturo, Selo, SeloAtrasado, Titulo } from "../_componentes/ui";

const FILTROS = [
  { id: "todos", rotulo: "Todos" },
  { id: "meus", rotulo: "Meus pacientes" },
  { id: "atrasados", rotulo: "Atrasados" },
] as const;

function tempoNaEtapa(horas: number): string {
  if (horas < 24) return `${Math.floor(horas)} h na etapa`;
  const dias = Math.floor(horas / 24);
  return `${dias} ${dias === 1 ? "dia" : "dias"} na etapa`;
}

async function FunilConteudo({ searchParams }: PageProps<"/funil">) {
  const ctx = await carregarContexto();
  const { dados, agora, membro } = ctx;
  if (!membro) return <AcessoIndisponivel emTeste={ctx.pessoasDoSeletor.length > 0} />;
  const nomes = mapasDeNomes(ctx);
  const sp = await searchParams;
  const filtro = FILTROS.find((f) => f.id === sp.filtro)?.id ?? "todos";

  const etapas = [...dados.etapas].sort((a, b) => a.position - b.position);
  const ehMeu = (c: (typeof dados.cards)[number]) =>
    membro.role === "medico" ? c.doctor_id === membro.doctor_id : c.owner_id === membro.id;

  return (
    <div>
      <Titulo
        titulo="Funil de pacientes"
        descricao="Do primeiro contato ao retorno marcado. Arrastar os cards chega na Etapa 6."
        acoes={<BotaoFuturo etapa={5}>Novo contato</BotaoFuturo>}
      />
      <div className="mb-4 flex gap-2 text-sm">
        {FILTROS.map((f) => (
          <Link
            key={f.id}
            href={f.id === "todos" ? "/funil" : `/funil?filtro=${f.id}`}
            className={`rounded-full border px-3 py-1.5 ${filtro === f.id ? "border-marca-azul bg-marca-azul text-white" : "border-marca-azul/10 bg-white"}`}
          >
            {f.rotulo}
          </Link>
        ))}
      </div>

      <div className="flex gap-3 overflow-x-auto pb-4">
        {etapas.map((etapa) => {
          const daEtapa = dados.cards.filter((c) => c.stage_id === etapa.id);
          const visiveis = daEtapa.filter((c) => {
            if (filtro === "meus") return ehMeu(c);
            if (filtro === "atrasados") return estaAtrasado(c, etapa, agora);
            return true;
          });
          const prazo = etapa.is_won || etapa.is_lost
            ? "etapa final"
            : etapa.sla_hours === null
              ? "prazo a definir"
              : `prazo fictício: ${etapa.sla_hours} h`;
          return (
            <section key={etapa.id} className="w-64 shrink-0 rounded-[20px] border border-marca-azul/10 bg-marca-azul/5 p-2">
              <header className="mb-2 px-1">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-semibold text-marca-azul-medio">{etapa.name}</h2>
                  <span className="rounded-full bg-white px-2 text-xs text-marca-azul-medio">{daEtapa.length}</span>
                </div>
                <p className="text-xs text-marca-azul-medio">{prazo}</p>
              </header>
              <ul className="flex flex-col gap-2">
                {visiveis.map((c) => (
                  <li key={c.id} className="rounded-2xl border border-marca-azul/10 bg-white p-2.5 text-sm">
                    <Link href={`/pacientes/${c.patient_id}`} className="font-medium text-marca-azul hover:underline">
                      {nomes.paciente.get(c.patient_id)}
                    </Link>
                    <p className="text-xs text-marca-azul-medio">
                      {c.doctor_id ? nomes.medico.get(c.doctor_id) : "sem médico"} · {c.source}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1 text-xs text-marca-azul-medio">
                      {tempoNaEtapa(horasEntre(c.stage_updated_at, agora))}
                      {estaAtrasado(c, etapa, agora) ? <SeloAtrasado /> : null}
                      {c.lost_reason ? <Selo>{c.lost_reason}</Selo> : null}
                    </div>
                  </li>
                ))}
                {visiveis.length === 0 ? <li className="px-1 text-xs text-marca-azul-medio">Nenhum card.</li> : null}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export default function Funil(props: PageProps<"/funil">) {
  return (
    <Suspense fallback={<Carregando />}>
      <FunilConteudo {...props} />
    </Suspense>
  );
}

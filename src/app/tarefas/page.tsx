import { Suspense } from "react";
import Carregando from "../_componentes/carregando";
import Link from "next/link";
import { diaNoFuso, formatarDataHora, inicioDoDia, somarDias } from "@/domain/datas";
import type { Tarefa } from "@/domain/tipos";
import { carregarContexto } from "@/server/contexto";
import { mapasDeNomes } from "../_componentes/nomes";
import { AcessoIndisponivel, BotaoFuturo, Cartao, Titulo, Vazio } from "../_componentes/ui";

async function TarefasConteudo({ searchParams }: PageProps<"/tarefas">) {
  const ctx = await carregarContexto();
  const { dados, agora, fuso, membro } = ctx;
  if (!membro) return <AcessoIndisponivel emTeste={ctx.pessoasDoSeletor.length > 0} />;
  const nomes = mapasDeNomes(ctx);
  const sp = await searchParams;
  const todas = sp.escopo === "todas";

  const agoraIso = agora.toISOString();
  const fimDeHoje = inicioDoDia(somarDias(diaNoFuso(agora, fuso), 1), fuso);
  const base = dados.tarefas
    .filter((t) => todas || t.owner_id === membro.id)
    .sort((a, b) => a.due_at.localeCompare(b.due_at));
  const abertas = base.filter((t) => !t.done_at);
  const grupos: [string, Tarefa[]][] = [
    ["Vencidas", abertas.filter((t) => t.due_at < agoraIso)],
    ["Hoje", abertas.filter((t) => t.due_at >= agoraIso && t.due_at < fimDeHoje)],
    ["Próximas", abertas.filter((t) => t.due_at >= fimDeHoje)],
    ["Concluídas", base.filter((t) => t.done_at)],
  ];

  return (
    <div>
      <Titulo
        titulo="Tarefas"
        descricao="Cada pendência tem dono e data. As vencidas ficam no topo."
        acoes={<BotaoFuturo etapa={8}>Nova tarefa</BotaoFuturo>}
      />
      <div className="mb-4 flex gap-2 text-sm">
        <Link href="/tarefas" className={`rounded-full border px-3 py-1.5 ${!todas ? "border-marca-azul bg-marca-azul text-white" : "border-marca-azul/10 bg-white"}`}>
          Minhas
        </Link>
        <Link href="/tarefas?escopo=todas" className={`rounded-full border px-3 py-1.5 ${todas ? "border-marca-azul bg-marca-azul text-white" : "border-marca-azul/10 bg-white"}`}>
          {membro.role === "medico" ? "Dos meus pacientes" : "Toda a equipe"}
        </Link>
      </div>

      <div className="flex flex-col gap-4">
        {grupos.map(([titulo, lista]) => (
          <Cartao key={titulo} titulo={`${titulo} (${lista.length})`}>
            {lista.length === 0 ? (
              <Vazio>Nada aqui.</Vazio>
            ) : (
              <ul className="divide-y divide-marca-azul/10">
                {lista.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                    <span className={t.done_at ? "text-marca-azul-medio line-through" : titulo === "Vencidas" ? "font-medium text-rose-700" : "font-medium text-marca-azul"}>
                      {t.title}
                    </span>
                    {t.patient_id ? (
                      <Link href={`/pacientes/${t.patient_id}`} className="text-marca-azul-medio hover:underline">
                        {nomes.paciente.get(t.patient_id)}
                      </Link>
                    ) : null}
                    <span className="ml-auto text-marca-azul-medio">
                      {todas ? `${nomes.pessoa.get(t.owner_id)} · ` : ""}até {formatarDataHora(t.due_at, fuso)} · {t.origin}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Cartao>
        ))}
      </div>
    </div>
  );
}

export default function Tarefas(props: PageProps<"/tarefas">) {
  return (
    <Suspense fallback={<Carregando />}>
      <TarefasConteudo {...props} />
    </Suspense>
  );
}

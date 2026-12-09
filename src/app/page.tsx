import { Suspense } from "react";
import Carregando from "./_componentes/carregando";
import Link from "next/link";
import { diaNoFuso, formatarDataHora, formatarHora, inicioDoDia, somarDias } from "@/domain/datas";
import { estaAtrasado } from "@/domain/funil";
import {
  formatarPercentual,
  novosContatosNaSemana,
  pacientesSemRetornoMarcado,
  taxaDeComparecimento,
} from "@/domain/indicadores";
import { carregarContexto } from "@/server/contexto";
import { mapasDeNomes } from "./_componentes/nomes";
import { COR_CONSULTA, ROTULO_CONSULTA } from "./_componentes/rotulos";
import { AcessoIndisponivel, Cartao, Selo, SeloAtrasado, Titulo, Vazio } from "./_componentes/ui";

async function VisaoDoDiaConteudo() {
  const ctx = await carregarContexto();
  const { dados, agora, fuso, membro } = ctx;
  if (!membro) return <AcessoIndisponivel emTeste={ctx.pessoasDoSeletor.length > 0} />;
  const nomes = mapasDeNomes(ctx);
  const hoje = diaNoFuso(agora, fuso);
  const amanha = somarDias(hoje, 1);

  const etapaCompareceu = dados.etapas.find((e) => e.name === "Compareceu");
  const numeros = [
    {
      rotulo: "Novos contatos na semana",
      valor: String(novosContatosNaSemana(dados.pacientes, agora)),
      definicao: "Fichas criadas nos últimos 7 dias.",
      href: "/pacientes",
    },
    {
      rotulo: "Taxa de comparecimento",
      valor: formatarPercentual(taxaDeComparecimento(dados.consultas, agora)),
      definicao: "Realizadas ÷ (realizadas + faltas), nos últimos 30 dias.",
      href: "/agenda",
    },
    {
      rotulo: "Pacientes sem retorno marcado",
      valor: String(etapaCompareceu ? pacientesSemRetornoMarcado(dados.cards, etapaCompareceu.id) : 0),
      definicao: "Pacientes na etapa Compareceu do funil, ainda sem retorno.",
      href: "/funil",
    },
  ];

  const agendaHoje = dados.consultas
    .filter((c) => diaNoFuso(c.starts_at, fuso) === hoje)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const confirmar = dados.consultas.filter(
    (c) => diaNoFuso(c.starts_at, fuso) === amanha && c.status === "agendada",
  );
  const atrasados = dados.cards.filter((c) => {
    const etapa = nomes.etapa.get(c.stage_id);
    return etapa ? estaAtrasado(c, etapa, agora) : false;
  });
  const fimDeHoje = inicioDoDia(amanha, fuso);
  const minhasTarefas = dados.tarefas
    .filter((t) => t.owner_id === membro.id && !t.done_at && t.due_at < fimDeHoje)
    .sort((a, b) => a.due_at.localeCompare(b.due_at));

  return (
    <div>
      <Titulo titulo="Visão do dia" descricao={`Olá, ${membro.full_name}. Os dados desta tela são fictícios.`} />

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        {numeros.map((n) => (
          <Link key={n.rotulo} href={n.href} className="rounded-[20px] border border-marca-azul/10 bg-white p-4 hover:border-marca-dourado">
            <p className="text-sm text-marca-azul-medio">{n.rotulo}</p>
            <p className="mt-1 text-3xl font-semibold text-marca-azul">{n.valor}</p>
            <p className="mt-2 text-xs text-marca-azul-medio">{n.definicao}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo={`Agenda de hoje (${agendaHoje.length})`}>
          {agendaHoje.length === 0 ? (
            <Vazio>Nenhuma consulta hoje.</Vazio>
          ) : (
            <ul className="divide-y divide-marca-azul/10">
              {agendaHoje.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="w-14 font-mono text-marca-azul-medio">{formatarHora(c.starts_at, fuso)}</span>
                  <Link href={`/pacientes/${c.patient_id}`} className="flex-1 font-medium text-marca-azul hover:underline">
                    {nomes.paciente.get(c.patient_id)}
                  </Link>
                  <span className="text-marca-azul-medio">{nomes.medico.get(c.doctor_id)}</span>
                  <Selo cor={COR_CONSULTA[c.status]}>{ROTULO_CONSULTA[c.status]}</Selo>
                </li>
              ))}
            </ul>
          )}
        </Cartao>

        <Cartao titulo="Alertas">
          <div className="flex flex-col gap-4 text-sm">
            <div>
              <p className="mb-1 font-medium text-marca-azul-medio">Confirmar as consultas de amanhã ({confirmar.length})</p>
              {confirmar.length === 0 ? (
                <Vazio>Nada a confirmar.</Vazio>
              ) : (
                <ul className="list-inside list-disc text-marca-azul-medio">
                  {confirmar.map((c) => (
                    <li key={c.id}>
                      <Link href={`/pacientes/${c.patient_id}`} className="hover:underline">
                        {nomes.paciente.get(c.patient_id)}
                      </Link>{" "}
                      às {formatarHora(c.starts_at, fuso)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <p className="mb-1 font-medium text-marca-azul-medio">Cards atrasados no funil ({atrasados.length})</p>
              {atrasados.length === 0 ? (
                <Vazio>Nenhum card atrasado.</Vazio>
              ) : (
                <ul className="flex flex-col gap-1">
                  {atrasados.map((c) => (
                    <li key={c.id} className="flex items-center gap-2">
                      <SeloAtrasado />
                      <Link href={`/pacientes/${c.patient_id}`} className="hover:underline">
                        {nomes.paciente.get(c.patient_id)}
                      </Link>
                      <span className="text-marca-azul-medio">em {nomes.etapa.get(c.stage_id)?.name}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Cartao>

        <Cartao titulo={`Minhas tarefas de hoje (${minhasTarefas.length})`} className="lg:col-span-2">
          {minhasTarefas.length === 0 ? (
            <Vazio>Nenhuma tarefa para hoje.</Vazio>
          ) : (
            <ul className="divide-y divide-marca-azul/10">
              {minhasTarefas.map((t) => {
                const vencida = t.due_at < agora.toISOString();
                return (
                  <li key={t.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                    {vencida ? <Selo cor="bg-rose-50 text-rose-700 ring-rose-200">Vencida</Selo> : null}
                    <span className="font-medium text-marca-azul">{t.title}</span>
                    {t.patient_id ? (
                      <Link href={`/pacientes/${t.patient_id}`} className="text-marca-azul-medio hover:underline">
                        {nomes.paciente.get(t.patient_id)}
                      </Link>
                    ) : null}
                    <span className="ml-auto text-marca-azul-medio">até {formatarDataHora(t.due_at, fuso)}</span>
                  </li>
                );
              })}
            </ul>
          )}
          <Link href="/tarefas" className="mt-3 inline-block text-sm text-marca-azul-medio underline">
            Ver todas as tarefas
          </Link>
        </Cartao>
      </div>
    </div>
  );
}

export default function VisaoDoDia() {
  return (
    <Suspense fallback={<Carregando />}>
      <VisaoDoDiaConteudo />
    </Suspense>
  );
}

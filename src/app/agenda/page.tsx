import { Suspense } from "react";
import Carregando from "../_componentes/carregando";
import Link from "next/link";
import { diaNoFuso, formatarHora, rotuloDia, segundaDaSemana, somarDias } from "@/domain/datas";
import type { Consulta } from "@/domain/tipos";
import { carregarContexto } from "@/server/contexto";
import { mapasDeNomes } from "../_componentes/nomes";
import { COR_CONSULTA, ROTULO_CONSULTA } from "../_componentes/rotulos";
import { AcessoIndisponivel, Aviso, BotaoFuturo, Cartao, Selo, Titulo, Vazio } from "../_componentes/ui";

const DIA_VALIDO = /^\d{4}-\d{2}-\d{2}$/;

function texto(v: string | string[] | undefined): string {
  return typeof v === "string" ? v : "";
}

async function AgendaConteudo({ searchParams }: PageProps<"/agenda">) {
  const ctx = await carregarContexto();
  const { dados, agora, fuso, membro } = ctx;
  if (!membro) return <AcessoIndisponivel emTeste={ctx.pessoasDoSeletor.length > 0} />;
  const nomes = mapasDeNomes(ctx);
  const sp = await searchParams;

  const visao = texto(sp.visao) === "dia" ? "dia" : "semana";
  const hoje = diaNoFuso(agora, fuso);
  const dia = DIA_VALIDO.test(texto(sp.data)) ? texto(sp.data) : hoje;
  const medico = texto(sp.medico);
  const sala = texto(sp.sala);

  const filtradas = dados.consultas.filter(
    (c) => (!medico || c.doctor_id === medico) && (!sala || c.room_id === sala),
  );
  const doDia = (d: string) =>
    filtradas
      .filter((c) => diaNoFuso(c.starts_at, fuso) === d)
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at));

  const inicio = visao === "semana" ? segundaDaSemana(dia) : dia;
  const dias = visao === "semana" ? Array.from({ length: 7 }, (_, i) => somarDias(inicio, i)) : [dia];
  const passo = visao === "semana" ? 7 : 1;

  const link = (mudancas: Record<string, string>) => {
    const p = new URLSearchParams({ visao, data: dia, medico, sala, ...mudancas });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    return `/agenda?${p.toString()}`;
  };

  const linha = (c: Consulta) => (
    <li key={c.id} className="rounded-2xl border border-marca-azul/10 bg-white p-2.5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <span className="font-mono text-marca-azul-medio">{formatarHora(c.starts_at, fuso)}</span>
        <Selo cor={COR_CONSULTA[c.status]}>{ROTULO_CONSULTA[c.status]}</Selo>
      </div>
      <Link href={`/pacientes/${c.patient_id}`} className="mt-1 block font-medium text-marca-azul hover:underline">
        {nomes.paciente.get(c.patient_id)}
      </Link>
      <p className="text-xs text-marca-azul-medio">
        {c.kind} · {nomes.medico.get(c.doctor_id)} · {c.room_id ? nomes.sala.get(c.room_id) : "sem sala"}
      </p>
    </li>
  );

  return (
    <div>
      <Titulo
        titulo="Agenda"
        descricao={membro.role === "medico" ? "Você vê só a sua agenda." : "Agenda de todos os médicos."}
        acoes={<BotaoFuturo etapa={7}>Agendar consulta</BotaoFuturo>}
      />
      <Aviso>
        Os horários de atendimento da clínica ainda não foram informados. Os horários livres aparecem quando você
        passar esses dados.
      </Aviso>

      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <div className="flex overflow-hidden rounded-full border border-marca-azul/10 bg-white">
          <Link href={link({ visao: "dia" })} className={`px-3 py-1.5 ${visao === "dia" ? "bg-marca-azul text-white" : ""}`}>
            Dia
          </Link>
          <Link href={link({ visao: "semana" })} className={`px-3 py-1.5 ${visao === "semana" ? "bg-marca-azul text-white" : ""}`}>
            Semana
          </Link>
        </div>
        <Link href={link({ data: somarDias(dia, -passo) })} className="rounded-full border border-marca-azul/10 bg-white px-3 py-1.5">
          ← Anterior
        </Link>
        <Link href={link({ data: hoje })} className="rounded-full border border-marca-azul/10 bg-white px-3 py-1.5">
          Hoje
        </Link>
        <Link href={link({ data: somarDias(dia, passo) })} className="rounded-full border border-marca-azul/10 bg-white px-3 py-1.5">
          Próximo →
        </Link>

        <form action="/agenda" className="ml-auto flex flex-wrap items-center gap-2">
          <input type="hidden" name="visao" value={visao} />
          <input type="hidden" name="data" value={dia} />
          {membro.role !== "medico" ? (
            <select name="medico" defaultValue={medico} className="rounded-full border border-marca-azul/10 bg-white px-2 py-1.5">
              <option value="">Todos os médicos</option>
              {dados.medicos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome}
                </option>
              ))}
            </select>
          ) : null}
          <select name="sala" defaultValue={sala} className="rounded-full border border-marca-azul/10 bg-white px-2 py-1.5">
            <option value="">Todas as salas</option>
            {dados.salas.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <button type="submit" className="rounded-full bg-marca-azul px-3 py-1.5 text-white">
            Filtrar
          </button>
        </form>
      </div>

      {visao === "dia" ? (
        <Cartao titulo={rotuloDia(dia)}>
          {doDia(dia).length === 0 ? <Vazio>Nenhuma consulta neste dia.</Vazio> : <ul className="flex flex-col gap-2">{doDia(dia).map(linha)}</ul>}
        </Cartao>
      ) : (
        <div className="grid gap-2 md:grid-cols-7">
          {dias.map((d) => (
            <div key={d} className={`rounded-[20px] border p-2 ${d === hoje ? "border-marca-azul bg-white" : "border-marca-azul/10 bg-marca-azul/5"}`}>
              <Link href={link({ visao: "dia", data: d })} className="mb-2 block text-xs font-semibold uppercase text-marca-azul-medio hover:underline">
                {rotuloDia(d)}
              </Link>
              {doDia(d).length === 0 ? (
                <p className="text-xs text-marca-cinza">—</p>
              ) : (
                <ul className="flex flex-col gap-2">{doDia(d).map(linha)}</ul>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Agenda(props: PageProps<"/agenda">) {
  return (
    <Suspense fallback={<Carregando />}>
      <AgendaConteudo {...props} />
    </Suspense>
  );
}

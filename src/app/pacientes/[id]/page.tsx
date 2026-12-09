import { Suspense } from "react";
import Carregando from "../../_componentes/carregando";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatarDataHora } from "@/domain/datas";
import { estaAtrasado } from "@/domain/funil";
import { formatarTelefone } from "@/domain/telefone";
import { carregarContexto } from "@/server/contexto";
import { mapasDeNomes } from "../../_componentes/nomes";
import { COR_CONSULTA, ROTULO_CONSULTA } from "../../_componentes/rotulos";
import { AcessoIndisponivel, BotaoFuturo, Cartao, Selo, SeloAtrasado, Vazio } from "../../_componentes/ui";

async function FichaDoPacienteConteudo({ params }: PageProps<"/pacientes/[id]">) {
  const ctx = await carregarContexto();
  const { dados, agora, fuso, membro } = ctx;
  if (!membro) return <AcessoIndisponivel emTeste={ctx.pessoasDoSeletor.length > 0} />;
  const { id } = await params;

  // Ficha fora do recorte e ficha inexistente têm a mesma resposta.
  const paciente = dados.pacientes.find((p) => p.id === id);
  if (!paciente) notFound();

  const nomes = mapasDeNomes(ctx);
  const card = dados.cards.find((c) => c.patient_id === id);
  const etapa = card ? nomes.etapa.get(card.stage_id) : undefined;
  const consultas = dados.consultas
    .filter((c) => c.patient_id === id)
    .sort((a, b) => b.starts_at.localeCompare(a.starts_at));
  const tarefas = dados.tarefas
    .filter((t) => t.patient_id === id)
    .sort((a, b) => a.due_at.localeCompare(b.due_at));
  const eventos = dados.eventos
    .filter((e) => e.patient_id === id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const campos: [string, string][] = [
    ["Telefone", formatarTelefone(paciente.phone_e164)],
    ["E-mail", paciente.email_key ?? "sem registro"],
    ["Forma de atendimento", paciente.payer],
    ["Origem", paciente.origin],
    ["Médico", paciente.doctor_id ? nomes.medico.get(paciente.doctor_id) ?? "—" : "—"],
    ["Responsável", paciente.owner_id ? nomes.pessoa.get(paciente.owner_id) ?? "—" : "—"],
    [
      "Aceita mensagens",
      paciente.opt_out_at
        ? `Não. Pediu descadastro em ${formatarDataHora(paciente.opt_out_at, fuso)}`
        : paciente.consent_whatsapp_at
          ? `Sim, desde ${formatarDataHora(paciente.consent_whatsapp_at, fuso)}`
          : "Sem registro de consentimento",
    ],
  ];

  return (
    <div>
      <Link href="/pacientes" className="text-sm text-marca-azul-medio hover:underline">
        ← Pacientes
      </Link>
      <div className="mb-4 mt-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-marca-azul">{paciente.full_name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-marca-azul-medio">
            Etapa: <strong>{etapa?.name ?? "sem card"}</strong>
            {card && etapa && estaAtrasado(card, etapa, agora) ? <SeloAtrasado /> : null}
            {card?.lost_reason ? <span>(motivo: {card.lost_reason})</span> : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <BotaoFuturo etapa={5}>Registrar contato</BotaoFuturo>
          <BotaoFuturo etapa={7}>Agendar</BotaoFuturo>
          <BotaoFuturo etapa={8}>Criar tarefa</BotaoFuturo>
        </div>
      </div>

      <div className="mb-4 rounded-[20px] border-l-8 border-marca-dourado bg-white px-4 py-3 text-sm text-marca-azul">
        <strong>Isto não é prontuário.</strong> Anamnese, evolução, exames, receitas e atestados ficam no prontuário da
        clínica.
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Cartao titulo="Contato">
          <dl className="flex flex-col gap-2 text-sm">
            {campos.map(([rotulo, valor]) => (
              <div key={rotulo}>
                <dt className="text-xs text-marca-azul-medio">{rotulo}</dt>
                <dd className="text-marca-azul">{valor}</dd>
              </div>
            ))}
          </dl>
        </Cartao>

        <Cartao titulo="Linha do tempo" className="lg:col-span-2">
          {eventos.length === 0 ? (
            <Vazio>Sem registros.</Vazio>
          ) : (
            <ol className="relative flex flex-col gap-3 border-l border-marca-azul/10 pl-4">
              {eventos.map((e) => (
                <li key={e.id} className="text-sm">
                  <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full border border-white bg-marca-dourado" />
                  <p className="text-marca-azul">{e.summary}</p>
                  <p className="text-xs text-marca-azul-medio">
                    {formatarDataHora(e.created_at, fuso)}
                    {e.actor_id ? ` · ${nomes.pessoa.get(e.actor_id) ?? ""}` : ""}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </Cartao>

        <Cartao titulo="Consultas">
          {consultas.length === 0 ? (
            <Vazio>Nenhuma consulta.</Vazio>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {consultas.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2">
                  <span>
                    {formatarDataHora(c.starts_at, fuso)} · {c.kind}
                  </span>
                  <Selo cor={COR_CONSULTA[c.status]}>{ROTULO_CONSULTA[c.status]}</Selo>
                </li>
              ))}
            </ul>
          )}
        </Cartao>

        <Cartao titulo="Tarefas" className="lg:col-span-2">
          {tarefas.length === 0 ? (
            <Vazio>Nenhuma tarefa.</Vazio>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {tarefas.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center gap-2">
                  {t.done_at ? (
                    <Selo cor="bg-emerald-50 text-emerald-700 ring-emerald-200">Concluída</Selo>
                  ) : t.due_at < agora.toISOString() ? (
                    <Selo cor="bg-rose-50 text-rose-700 ring-rose-200">Vencida</Selo>
                  ) : (
                    <Selo>Aberta</Selo>
                  )}
                  <span className={t.done_at ? "text-marca-azul-medio line-through" : "text-marca-azul"}>{t.title}</span>
                  <span className="ml-auto text-marca-azul-medio">
                    {nomes.pessoa.get(t.owner_id)} · até {formatarDataHora(t.due_at, fuso)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      </div>
    </div>
  );
}

export default function FichaDoPaciente(props: PageProps<"/pacientes/[id]">) {
  return (
    <Suspense fallback={<Carregando />}>
      <FichaDoPacienteConteudo {...props} />
    </Suspense>
  );
}

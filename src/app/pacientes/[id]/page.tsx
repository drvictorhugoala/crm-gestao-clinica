import { Suspense } from "react";
import Carregando from "../../_componentes/carregando";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatarDataHora } from "@/domain/datas";
import { estaAtrasado } from "@/domain/funil";
import { TIPOS_DE_CONTATO } from "@/domain/contato";
import { formatarTelefone, telefoneParaEdicao } from "@/domain/telefone";
import { carregarContexto } from "@/server/contexto";
import { juncoesDaFicha } from "@/server/identidade";
import { carregarAmbiente } from "@/server/sessao";
import { BotaoEnviar, Campo, Formulario } from "../../_componentes/formulario";
import { mapasDeNomes } from "../../_componentes/nomes";
import { COR_CONSULTA, ROTULO_CONSULTA } from "../../_componentes/rotulos";
import { AcessoIndisponivel, Aviso, BotaoFuturo, Cartao, Selo, SeloAtrasado, Vazio } from "../../_componentes/ui";
import { desfazer, editarContato, registrarContato } from "../acoes";

const AVISOS: Record<string, string> = {
  nova: "Ficha criada.",
  existente: "Já existia uma ficha com este e-mail ou telefone. O contato foi registrado nela, sem criar outra.",
  ambigua: "Ficha criada, mas o e-mail ou o telefone é igual ao de mais de uma ficha. Elas estão na fila de revisão, em Duplicadas.",
};

const CAMPO_TEXTO = "rounded-lg border border-marca-azul/20 bg-white px-3 py-2 text-marca-azul";

async function FichaDoPacienteConteudo({ params, searchParams }: PageProps<"/pacientes/[id]">) {
  const ctx = await carregarContexto();
  const { dados, agora, fuso, membro } = ctx;
  if (!membro) return <AcessoIndisponivel motivo={ctx.motivoSemAcesso} />;
  const { id } = await params;
  const sp = await searchParams;
  const aviso = typeof sp.aviso === "string" ? AVISOS[sp.aviso] : undefined;

  // Ficha fora do recorte e ficha inexistente têm a mesma resposta.
  const paciente = dados.pacientes.find((p) => p.id === id);
  if (!paciente) notFound();

  const amb = await carregarAmbiente();
  const juncoes = amb ? await juncoesDaFicha(amb.banco, amb.org.id, paciente.id) : [];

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
          <BotaoFuturo etapa={7}>Agendar</BotaoFuturo>
          <BotaoFuturo etapa={8}>Criar tarefa</BotaoFuturo>
        </div>
      </div>

      {aviso ? <Aviso>{aviso}</Aviso> : null}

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
          <details className="mt-4 border-t border-marca-azul/10 pt-3">
            <summary className="cursor-pointer text-sm font-medium text-marca-azul">Editar contato</summary>
            <Formulario acao={editarContato} ocultos={{ paciente: paciente.id }} className="mt-3 flex flex-col gap-3">
              <Campo nome="nome" rotulo="Nome">
                <input name="nome" required defaultValue={paciente.full_name} className={CAMPO_TEXTO} />
              </Campo>
              <Campo nome="telefone" rotulo={`Telefone (sem DDD, vale o ${dados.organizacao.default_area_code})`}>
                <input name="telefone" type="tel" defaultValue={telefoneParaEdicao(paciente.phone_e164)} className={CAMPO_TEXTO} />
              </Campo>
              <Campo nome="email" rotulo="E-mail">
                <input name="email" type="email" defaultValue={paciente.email_key ?? ""} className={CAMPO_TEXTO} />
              </Campo>
              <Campo nome="forma" rotulo="Forma de atendimento">
                <input name="forma" defaultValue={paciente.payer} className={CAMPO_TEXTO} />
              </Campo>
              <BotaoEnviar>Salvar</BotaoEnviar>
            </Formulario>
          </details>
          {juncoes.length > 0 ? (
            <div className="mt-4 border-t border-marca-azul/10 pt-3">
              <h3 className="text-xs font-semibold text-marca-azul-medio">Fichas unidas a esta</h3>
              <ul className="mt-2 flex flex-col gap-2 text-sm">
                {juncoes.map((j) => (
                  <li key={j.id} className="flex flex-col gap-1">
                    <span className="text-marca-azul">
                      {j.nome} <span className="text-xs text-marca-azul-medio">em {formatarDataHora(j.created_at, fuso)}</span>
                    </span>
                    <Formulario acao={desfazer} ocultos={{ juncao: j.id }} className="flex flex-col gap-1">
                      <BotaoEnviar discreto>Desfazer</BotaoEnviar>
                    </Formulario>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Cartao>

        <Cartao titulo="Linha do tempo" className="lg:col-span-2">
          <details className="mb-3">
            <summary className="cursor-pointer text-sm font-medium text-marca-azul">Registrar contato</summary>
            <Formulario acao={registrarContato} ocultos={{ paciente: paciente.id }} className="mt-3 flex flex-col gap-3">
              <Campo nome="tipo" rotulo="Tipo">
                <select name="tipo" defaultValue="Ligação" className={CAMPO_TEXTO}>
                  {TIPOS_DE_CONTATO.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </Campo>
              <Campo nome="resumo" rotulo="Resumo curto (sem informação clínica)">
                <input name="resumo" maxLength={200} className={CAMPO_TEXTO} />
              </Campo>
              <BotaoEnviar>Registrar</BotaoEnviar>
            </Formulario>
          </details>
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

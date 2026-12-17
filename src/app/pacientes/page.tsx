import { Suspense } from "react";
import Carregando from "../_componentes/carregando";
import Link from "next/link";
import { buscarFichas } from "@/domain/identidade";
import { podeAcessar } from "@/domain/recorte";
import { formatarTelefone } from "@/domain/telefone";
import { carregarContexto } from "@/server/contexto";
import { Campo, BotaoEnviar, Formulario } from "../_componentes/formulario";
import { mapasDeNomes } from "../_componentes/nomes";
import { AcessoIndisponivel, Selo, Titulo, Vazio } from "../_componentes/ui";
import { novoContato } from "./acoes";
import { Busca } from "./busca";

async function PacientesConteudo({ searchParams }: PageProps<"/pacientes">) {
  const ctx = await carregarContexto();
  const { dados, membro } = ctx;
  if (!membro) return <AcessoIndisponivel motivo={ctx.motivoSemAcesso} />;
  const nomes = mapasDeNomes(ctx);
  const sp = await searchParams;
  const busca = typeof sp.busca === "string" ? sp.busca.trim() : "";

  const etapaDe = new Map(dados.cards.map((c) => [c.patient_id, nomes.etapa.get(c.stage_id)?.name]));
  const lista = buscarFichas(dados.pacientes, busca, dados.organizacao.default_area_code)
    .slice()
    .sort((a, b) => a.full_name.localeCompare(b.full_name, "pt-BR"));
  const veDuplicadas = podeAcessar(membro.role, "duplicadas");

  return (
    <div>
      <Titulo
        titulo="Pacientes"
        descricao={membro.role === "medico" ? "Você vê só os seus pacientes." : `${dados.pacientes.length} fichas.`}
        acoes={
          veDuplicadas ? (
            <Link href="/pacientes/duplicadas" className="rounded-full px-3 py-1.5 text-sm font-medium text-marca-azul ring-1 ring-marca-azul/20 hover:bg-white">
              Duplicadas e revisão
            </Link>
          ) : null
        }
      />

      <details className="mb-4 rounded-[20px] border border-marca-azul/10 bg-white p-4">
        <summary className="cursor-pointer text-sm font-medium text-marca-azul">Novo contato</summary>
        <p className="mt-2 text-xs text-marca-azul-medio">
          Antes de criar, o sistema procura a mesma pessoa pelo e-mail e depois pelo telefone. Nome igual nunca une fichas.
        </p>
        <Formulario acao={novoContato} className="mt-3 grid gap-3 sm:grid-cols-2">
          <Campo nome="nome" rotulo="Nome" />
          <Campo nome="telefone" rotulo={`Telefone (sem DDD, vale o ${dados.organizacao.default_area_code})`} tipo="tel" obrigatorio={false} />
          <Campo nome="email" rotulo="E-mail" tipo="email" obrigatorio={false} />
          <Campo nome="forma" rotulo="Forma de atendimento">
            <input name="forma" list="formas" defaultValue="Particular" className="rounded-lg border border-marca-azul/20 bg-white px-3 py-2 text-marca-azul" />
            <datalist id="formas">
              <option value="Particular" />
            </datalist>
          </Campo>
          {membro.role !== "medico" ? (
            <Campo nome="medico" rotulo="Médico">
              <select name="medico" defaultValue="" className="rounded-lg border border-marca-azul/20 bg-white px-3 py-2 text-marca-azul">
                <option value="">Sem médico definido</option>
                {dados.medicos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome}
                  </option>
                ))}
              </select>
            </Campo>
          ) : null}
          <div className="sm:col-span-2">
            <BotaoEnviar>Salvar contato</BotaoEnviar>
          </div>
        </Formulario>
      </details>

      <Busca inicial={busca} />

      {lista.length === 0 ? (
        <Vazio>Nenhuma ficha encontrada.</Vazio>
      ) : (
        <div className="overflow-x-auto rounded-[20px] border border-marca-azul/10 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-marca-azul/10 text-xs uppercase text-marca-azul-medio">
              <tr>
                <th className="px-4 py-2">Nome</th>
                <th className="px-4 py-2">Telefone</th>
                <th className="px-4 py-2">Forma de atendimento</th>
                <th className="px-4 py-2">Médico</th>
                <th className="px-4 py-2">Etapa</th>
                <th className="px-4 py-2">Origem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-marca-azul/10">
              {lista.map((p) => (
                <tr key={p.id} className="hover:bg-marca-offwhite">
                  <td className="px-4 py-2 font-medium">
                    <Link href={`/pacientes/${p.id}`} className="hover:underline">
                      {p.full_name}
                    </Link>
                    {p.opt_out_at ? (
                      <span className="ml-2">
                        <Selo cor="bg-marca-azul/5 text-marca-azul-medio ring-marca-azul/15">Não aceita mensagens</Selo>
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-2 font-mono text-marca-azul-medio">{formatarTelefone(p.phone_e164)}</td>
                  <td className="px-4 py-2">{p.payer}</td>
                  <td className="px-4 py-2">{p.doctor_id ? nomes.medico.get(p.doctor_id) : "—"}</td>
                  <td className="px-4 py-2">{etapaDe.get(p.id) ?? "—"}</td>
                  <td className="px-4 py-2">{p.origin}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function Pacientes(props: PageProps<"/pacientes">) {
  return (
    <Suspense fallback={<Carregando />}>
      <PacientesConteudo {...props} />
    </Suspense>
  );
}

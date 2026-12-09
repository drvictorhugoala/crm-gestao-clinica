import { Suspense } from "react";
import Carregando from "../_componentes/carregando";
import Link from "next/link";
import { formatarTelefone } from "@/domain/telefone";
import { carregarContexto } from "@/server/contexto";
import { mapasDeNomes } from "../_componentes/nomes";
import { AcessoIndisponivel, BotaoFuturo, Selo, Titulo, Vazio } from "../_componentes/ui";

async function PacientesConteudo({ searchParams }: PageProps<"/pacientes">) {
  const ctx = await carregarContexto();
  const { dados, membro } = ctx;
  if (!membro) return <AcessoIndisponivel emTeste={ctx.pessoasDoSeletor.length > 0} />;
  const nomes = mapasDeNomes(ctx);
  const sp = await searchParams;
  const busca = typeof sp.busca === "string" ? sp.busca.trim() : "";

  const etapaDe = new Map(dados.cards.map((c) => [c.patient_id, nomes.etapa.get(c.stage_id)?.name]));
  const termo = busca.toLocaleLowerCase("pt-BR");
  const lista = dados.pacientes
    .filter((p) => !termo || p.full_name.toLocaleLowerCase("pt-BR").includes(termo))
    .sort((a, b) => a.full_name.localeCompare(b.full_name, "pt-BR"));

  return (
    <div>
      <Titulo
        titulo="Pacientes"
        descricao={membro.role === "medico" ? "Você vê só os seus pacientes." : `${dados.pacientes.length} fichas (fictícias).`}
        acoes={<BotaoFuturo etapa={5}>Novo contato</BotaoFuturo>}
      />
      <form action="/pacientes" className="mb-4 flex gap-2">
        <input
          name="busca"
          defaultValue={busca}
          placeholder="Buscar por nome"
          className="w-72 rounded-full border border-marca-azul/10 bg-white px-3 py-1.5 text-sm"
        />
        <button type="submit" className="rounded-full bg-marca-azul px-3 py-1.5 text-sm text-white">
          Buscar
        </button>
        <p className="self-center text-xs text-marca-azul-medio">Busca por telefone e busca enquanto digita chegam na Etapa 5.</p>
      </form>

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

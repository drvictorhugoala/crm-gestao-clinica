import { Suspense } from "react";
import Carregando from "../_componentes/carregando";
import { notFound } from "next/navigation";
import { podeAcessar } from "@/domain/recorte";
import { carregarContexto } from "@/server/contexto";
import { ROTULO_PERFIL, ROTULO_SITUACAO_ACESSO } from "../_componentes/rotulos";
import { AcessoIndisponivel, BotaoFuturo, Cartao, Selo, Titulo } from "../_componentes/ui";

/** Tabela "Perfis e recorte de dados" do guia. */
const QUEM_VE: [string, string, string, string][] = [
  ["Agenda", "Tudo", "A sua", "Tudo"],
  ["Pacientes, funil e jornadas", "Tudo", "Os seus", "Tudo"],
  ["Produção médica", "Todas", "A sua", "Não vê"],
  ["Caixa, contratos, equipe, auditoria", "Vê", "Não vê", "Não vê"],
];

async function EquipeConteudo() {
  const { dados, membro, pessoasDoSeletor } = await carregarContexto();
  if (!membro) return <AcessoIndisponivel emTeste={pessoasDoSeletor.length > 0} />;
  // Quem não pode ver recebe a mesma resposta de página inexistente.
  if (!podeAcessar(membro?.role, "equipe")) notFound();

  return (
    <div>
      <Titulo
        titulo="Equipe e permissões"
        descricao="Só o gestor vê esta tela."
        acoes={<BotaoFuturo etapa={4}>Enviar convite</BotaoFuturo>}
      />
      <div className="flex flex-col gap-4">
        <div className="overflow-x-auto rounded-[20px] border border-marca-azul/10 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-marca-azul/10 text-xs uppercase text-marca-azul-medio">
              <tr>
                <th className="px-4 py-2">Nome</th>
                <th className="px-4 py-2">E-mail</th>
                <th className="px-4 py-2">Perfil</th>
                <th className="px-4 py-2">Situação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-marca-azul/10">
              {dados.equipe.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-2 font-medium">{m.full_name}</td>
                  <td className="px-4 py-2 text-marca-azul-medio">{m.email}</td>
                  <td className="px-4 py-2">{ROTULO_PERFIL[m.role]}</td>
                  <td className="px-4 py-2">
                    <Selo cor={m.status === "ativo" ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-amber-50 text-amber-800 ring-amber-200"}>
                      {ROTULO_SITUACAO_ACESSO[m.status]}
                    </Selo>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Cartao titulo="O que cada perfil vê">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-marca-azul-medio">
              <tr>
                <th className="py-1">Área</th>
                <th className="py-1">Gestor</th>
                <th className="py-1">Médico</th>
                <th className="py-1">Recepção</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-marca-azul/10">
              {QUEM_VE.map(([area, ...perfis]) => (
                <tr key={area}>
                  <td className="py-1.5 font-medium">{area}</td>
                  {perfis.map((v, i) => (
                    <td key={i} className="py-1.5 text-marca-azul-medio">{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Cartao>

        <Cartao titulo="Auditoria">
          <p className="text-sm text-marca-azul-medio">
            O registro de quem fez o quê (convites, suspensões, logins bloqueados e outros) chega na Etapa 4.
          </p>
        </Cartao>
      </div>
    </div>
  );
}

export default function Equipe() {
  return (
    <Suspense fallback={<Carregando />}>
      <EquipeConteudo />
    </Suspense>
  );
}

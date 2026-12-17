import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatarDataHora } from "@/domain/datas";
import { podeAcessar } from "@/domain/recorte";
import { listarAuditoria } from "@/server/auditoria";
import { carregarContexto } from "@/server/contexto";
import { exigirMembroAtivo } from "@/server/sessao";
import Carregando from "../_componentes/carregando";
import { AcessoIndisponivel, Titulo, Vazio } from "../_componentes/ui";

const ROTULO_ACAO: Record<string, string> = {
  primeiro_gestor: "Primeiro gestor criado",
  convite: "Convite",
  convite_reenviado: "Novo link de convite",
  primeiro_acesso: "Primeiro acesso",
  suspensao: "Suspensão",
  reativacao: "Reativação",
  mudanca_perfil: "Mudança de perfil",
  login_bloqueado: "Login bloqueado",
  acesso_negado: "Acesso negado",
  juncao: "Junção de fichas",
  juncao_desfeita: "Junção desfeita",
  identidade_config: "Regra de identidade alterada",
  importacao: "Importação de pacientes",
};

async function AuditoriaConteudo() {
  const { membro, motivoSemAcesso, dados, fuso } = await carregarContexto();
  if (!membro) return <AcessoIndisponivel motivo={motivoSemAcesso} />;
  if (!podeAcessar(membro.role, "auditoria")) notFound();
  const ctx = await exigirMembroAtivo();
  if (!ctx) notFound();
  const eventos = await listarAuditoria(ctx.banco, ctx.org.id);
  const nomes = new Map(dados.pessoas.map((p) => [p.id, p.full_name]));
  const nome = (id: string | null) => (id ? nomes.get(id) ?? "pessoa removida" : "sistema");

  return (
    <div>
      <Titulo titulo="Auditoria" descricao="Quem fez o quê, quando. Só o gestor vê. Sem nenhum dado de paciente." />
      {eventos.length === 0 ? (
        <Vazio>Nenhum evento registrado ainda.</Vazio>
      ) : (
        <div className="overflow-x-auto rounded-[20px] border border-marca-azul/10 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-marca-azul/10 text-xs uppercase text-marca-azul-medio">
              <tr>
                <th className="px-4 py-2">Quando</th>
                <th className="px-4 py-2">Quem</th>
                <th className="px-4 py-2">O quê</th>
                <th className="px-4 py-2">Sobre</th>
                <th className="px-4 py-2">Resultado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-marca-azul/10">
              {eventos.map((e) => (
                <tr key={e.id}>
                  <td className="whitespace-nowrap px-4 py-2 text-marca-azul-medio">{formatarDataHora(e.created_at, fuso)}</td>
                  <td className="px-4 py-2">{nome(e.actor_id)}</td>
                  <td className="px-4 py-2 font-medium">{ROTULO_ACAO[e.action] ?? e.action}</td>
                  <td className="px-4 py-2 text-marca-azul-medio">
                    {e.target_type === "staff_member" ? nome(e.target_id) : e.target_type ?? ""}
                  </td>
                  <td className="px-4 py-2 text-marca-azul-medio">{e.outcome}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function Auditoria() {
  return (
    <Suspense fallback={<Carregando />}>
      <AuditoriaConteudo />
    </Suspense>
  );
}

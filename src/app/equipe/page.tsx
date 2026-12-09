import { Suspense } from "react";
import { notFound } from "next/navigation";
import { podeAcessar } from "@/domain/recorte";
import { carregarContexto } from "@/server/contexto";
import Carregando from "../_componentes/carregando";
import { BotaoEnviar, Campo, Formulario } from "../_componentes/formulario";
import { ROTULO_PERFIL, ROTULO_SITUACAO_ACESSO } from "../_componentes/rotulos";
import { AcessoIndisponivel, Cartao, Selo, Titulo } from "../_componentes/ui";
import { convidar, mudarPerfil, reativar, reenviarConvite, suspender } from "./acoes";

/** Tabela "Perfis e recorte de dados" do guia. */
const QUEM_VE: [string, string, string, string][] = [
  ["Agenda", "Tudo", "A sua", "Tudo"],
  ["Pacientes, funil e jornadas", "Tudo", "Os seus", "Tudo"],
  ["Produção médica", "Todas", "A sua", "Não vê"],
  ["Caixa, contratos, equipe, auditoria", "Vê", "Não vê", "Não vê"],
];

const SELECT = "rounded-lg border border-marca-azul/20 bg-white px-2 py-1.5 text-sm text-marca-azul";

function EscolhaPerfil({ medicos, padrao }: { medicos: { id: string; nome: string }[]; padrao?: string }) {
  return (
    <>
      <select name="perfil" required defaultValue={padrao ?? ""} className={SELECT} aria-label="Perfil">
        <option value="" disabled>Perfil…</option>
        <option value="recepcao">Recepção</option>
        <option value="medico">Médico</option>
        <option value="gestor">Gestor</option>
      </select>
      <select name="medico" defaultValue="" className={SELECT} aria-label="Qual médico (só para o perfil médico)">
        <option value="">Médico (só para o perfil médico)</option>
        {medicos.map((m) => (
          <option key={m.id} value={m.id}>{m.nome}</option>
        ))}
      </select>
    </>
  );
}

async function EquipeConteudo() {
  const { dados, membro, motivoSemAcesso } = await carregarContexto();
  if (!membro) return <AcessoIndisponivel motivo={motivoSemAcesso} />;
  // Quem não pode ver recebe a mesma resposta de página inexistente.
  if (!podeAcessar(membro.role, "equipe")) notFound();

  return (
    <div>
      <Titulo titulo="Equipe e permissões" descricao="Só o gestor vê esta tela. Tudo o que é feito aqui fica na auditoria." />
      <div className="flex flex-col gap-4">
        <Cartao titulo="Convidar pessoa">
          <Formulario acao={convidar} className="flex flex-col gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo nome="nome" rotulo="Nome" autoComplete="off" />
              <Campo nome="email" rotulo="E-mail" tipo="email" autoComplete="off" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <EscolhaPerfil medicos={dados.medicos} />
              <BotaoEnviar>Enviar convite</BotaoEnviar>
            </div>
            <p className="text-xs text-marca-azul-medio">
              O link de primeiro acesso vai por e-mail. Se o envio não estiver configurado ou falhar, o link aparece aqui para você mandar à pessoa.
            </p>
          </Formulario>
        </Cartao>

        <div className="overflow-x-auto rounded-[20px] border border-marca-azul/10 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-marca-azul/10 text-xs uppercase text-marca-azul-medio">
              <tr>
                <th className="px-4 py-2">Nome</th>
                <th className="px-4 py-2">E-mail</th>
                <th className="px-4 py-2">Perfil</th>
                <th className="px-4 py-2">Situação</th>
                <th className="px-4 py-2">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-marca-azul/10">
              {dados.equipe.map((m) => {
                const souEu = m.id === membro.id;
                return (
                  <tr key={m.id} className="align-top">
                    <td className="px-4 py-2 font-medium">{m.full_name}{souEu ? <span className="text-marca-azul-medio"> (você)</span> : null}</td>
                    <td className="px-4 py-2 text-marca-azul-medio">{m.email}</td>
                    <td className="px-4 py-2">{ROTULO_PERFIL[m.role] ?? m.role}</td>
                    <td className="px-4 py-2">
                      <Selo cor={m.status === "ativo" ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-amber-50 text-amber-800 ring-amber-200"}>
                        {ROTULO_SITUACAO_ACESSO[m.status] ?? m.status}
                      </Selo>
                    </td>
                    <td className="px-4 py-2">
                      {souEu ? null : (
                        <div className="flex flex-col gap-2">
                          {m.status === "convidado" ? (
                            <Formulario acao={reenviarConvite} ocultos={{ id: m.id }} className="flex flex-col gap-1">
                              <BotaoEnviar discreto>Reenviar convite</BotaoEnviar>
                            </Formulario>
                          ) : null}
                          {m.status === "suspenso" ? (
                            <Formulario acao={reativar} ocultos={{ id: m.id }} className="flex flex-col gap-1">
                              <BotaoEnviar discreto>Reativar</BotaoEnviar>
                            </Formulario>
                          ) : (
                            <Formulario acao={suspender} ocultos={{ id: m.id }} className="flex flex-col gap-1">
                              <BotaoEnviar discreto>Suspender</BotaoEnviar>
                            </Formulario>
                          )}
                          <Formulario acao={mudarPerfil} ocultos={{ id: m.id }} className="flex flex-wrap items-center gap-1">
                            <EscolhaPerfil medicos={dados.medicos} padrao={m.role} />
                            <BotaoEnviar discreto>Mudar perfil</BotaoEnviar>
                          </Formulario>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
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

import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatarDataHora } from "@/domain/datas";
import { simularJuncao } from "@/domain/identidade";
import { podeAcessar } from "@/domain/recorte";
import { formatarTelefone } from "@/domain/telefone";
import type { ModoIdentidade, Paciente } from "@/domain/tipos";
import { carregarContexto } from "@/server/contexto";
import { fichasParaIdentidade, lerJuncoes, lerRevisoes, nomesDasFichas, paresSeparados } from "@/server/identidade";
import { carregarAmbiente } from "@/server/sessao";
import Carregando from "../../_componentes/carregando";
import { BotaoEnviar, Campo, Formulario } from "../../_componentes/formulario";
import { AcessoIndisponivel, Cartao, Selo, Titulo, Vazio } from "../../_componentes/ui";
import { aplicarJuncoes, desfazer, manterSeparadas, salvarRegraIdentidade, unirGrupo } from "../acoes";

const MODOS: Record<ModoIdentidade, { rotulo: string; explica: string }> = {
  simular: { rotulo: "Simular", explica: "Mostra o que seria unido, sem mudar nada." },
  aplicar: { rotulo: "Aplicar", explica: "Une as duplicadas quando alguém clica em “Unir agora”. Cada junção pode ser desfeita." },
  desligada: { rotulo: "Desligada", explica: "A regra não procura duplicadas. A fila de revisão continua funcionando." },
};

const CAMPO_TEXTO = "rounded-lg border border-marca-azul/20 bg-white px-3 py-2 text-marca-azul";

function LinhaFicha({ p }: { p: Paciente | undefined }) {
  if (!p) return <span className="text-marca-azul-medio">Ficha não disponível</span>;
  return (
    <span className="flex flex-wrap items-center gap-2">
      <Link href={`/pacientes/${p.id}`} className="font-medium text-marca-azul hover:underline">
        {p.full_name}
      </Link>
      <span className="font-mono text-xs text-marca-azul-medio">{formatarTelefone(p.phone_e164)}</span>
      <span className="text-xs text-marca-azul-medio">{p.email_key ?? "sem e-mail"}</span>
    </span>
  );
}

async function DuplicadasConteudo() {
  const ctx = await carregarContexto();
  const { membro, dados, fuso } = ctx;
  if (!membro) return <AcessoIndisponivel motivo={ctx.motivoSemAcesso} />;
  if (!podeAcessar(membro.role, "duplicadas")) notFound();
  const amb = await carregarAmbiente();
  if (!amb) return <AcessoIndisponivel motivo="configuracao" />;

  const org = dados.organizacao;
  const [fichas, revisoes, juncoes] = await Promise.all([
    fichasParaIdentidade(amb.banco, amb.org.id),
    lerRevisoes(amb.banco, amb.org.id),
    lerJuncoes(amb.banco, amb.org.id),
  ]);
  const ficha = new Map(dados.pacientes.map((p) => [p.id, p]));
  const sim = org.identity_mode === "desligada" ? null : simularJuncao(fichas, paresSeparados(revisoes));
  const pendentes = revisoes.filter((r) => r.status === "pendente" && ficha.has(r.patient_a) && ficha.has(r.patient_b));
  const nomesAbsorvidas = await nomesDasFichas(amb.banco, amb.org.id, juncoes.map((j) => j.absorbed_id));

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Link href="/pacientes" className="text-sm text-marca-azul-medio hover:underline">
          ← Pacientes
        </Link>
        <div className="mt-2">
          <Titulo titulo="Duplicadas e revisão" descricao="Mesmo e-mail ou mesmo telefone (com ou sem o nono dígito) é a mesma pessoa. Nome nunca une fichas." />
        </div>
      </div>

      <Cartao titulo="Regra de identidade">
        <p className="text-sm text-marca-azul">
          Modo: <strong>{MODOS[org.identity_mode].rotulo}</strong>. {MODOS[org.identity_mode].explica}
        </p>
        <p className="mt-1 text-sm text-marca-azul">
          DDD usado quando o telefone chega sem DDD: <strong>{org.default_area_code}</strong>.
        </p>
        {membro.role === "gestor" ? (
          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-medium text-marca-azul">Mudar a regra</summary>
            <Formulario acao={salvarRegraIdentidade} className="mt-3 flex flex-wrap items-end gap-3">
              <Campo nome="modo" rotulo="Modo">
                <select name="modo" defaultValue={org.identity_mode} className={CAMPO_TEXTO}>
                  {(Object.keys(MODOS) as ModoIdentidade[]).map((m) => (
                    <option key={m} value={m}>
                      {MODOS[m].rotulo}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo nome="ddd" rotulo="DDD padrão">
                <input name="ddd" required inputMode="numeric" maxLength={2} defaultValue={org.default_area_code} className={`${CAMPO_TEXTO} w-20`} />
              </Campo>
              <BotaoEnviar>Salvar</BotaoEnviar>
            </Formulario>
          </details>
        ) : (
          <p className="mt-2 text-xs text-marca-azul-medio">Só o gestor muda o modo e o DDD.</p>
        )}
      </Cartao>

      {sim ? (
        <Cartao titulo={org.identity_mode === "simular" ? "Simulação: o que seria unido" : "Duplicadas encontradas"}>
          {sim.automaticos.length === 0 ? (
            <Vazio>Nenhuma ficha duplicada.</Vazio>
          ) : (
            <>
              <p className="mb-3 text-sm text-marca-azul">
                {sim.automaticos.length} {sim.automaticos.length === 1 ? "grupo" : "grupos"}: {sim.fichasAbsorvidas}{" "}
                {sim.fichasAbsorvidas === 1 ? "ficha seria unida" : "fichas seriam unidas"} à mais antiga de cada grupo.
              </p>
              <ul className="flex flex-col gap-3">
                {sim.automaticos.map((g) => (
                  <li key={g.ids.join()} className="rounded-xl border border-marca-azul/10 p-3">
                    <ul className="flex flex-col gap-1 text-sm">
                      {g.ids.map((id, i) => (
                        <li key={id} className="flex items-center gap-2">
                          {i === 0 ? <Selo>Fica</Selo> : <Selo cor="bg-white text-marca-azul-medio ring-marca-azul/15">Será unida</Selo>}
                          <LinhaFicha p={ficha.get(id)} />
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
              {org.identity_mode === "aplicar" ? (
                <Formulario acao={aplicarJuncoes} className="mt-3 flex flex-col gap-2">
                  <BotaoEnviar>Unir agora</BotaoEnviar>
                </Formulario>
              ) : (
                <p className="mt-3 text-xs text-marca-azul-medio">Nada foi mudado. Para unir, o gestor troca o modo para “Aplicar”.</p>
              )}
            </>
          )}
        </Cartao>
      ) : null}

      <Cartao titulo="Fila de revisão">
        {(sim?.revisao.length ?? 0) === 0 && pendentes.length === 0 ? (
          <Vazio>Nada esperando decisão.</Vazio>
        ) : (
          <ul className="flex flex-col gap-3">
            {sim?.revisao.map((g) => (
              <li key={g.ids.join()} className="rounded-xl border border-marca-azul/10 p-3">
                <p className="mb-2 text-xs text-marca-azul-medio">{g.motivo}</p>
                <ul className="flex flex-col gap-1 text-sm">
                  {g.ids.map((id) => (
                    <li key={id}>
                      <LinhaFicha p={ficha.get(id)} />
                    </li>
                  ))}
                </ul>
                <Formulario acao={unirGrupo} ocultos={{ ids: g.ids.join(",") }} className="mt-2 flex flex-col gap-1">
                  <BotaoEnviar discreto>Unir todas na mais antiga</BotaoEnviar>
                </Formulario>
              </li>
            ))}
            {pendentes.map((r) => (
              <li key={r.id} className="rounded-xl border border-marca-azul/10 p-3">
                <p className="mb-2 text-xs text-marca-azul-medio">
                  {r.reason} · {formatarDataHora(r.created_at, fuso)}
                </p>
                <ul className="flex flex-col gap-1 text-sm">
                  <li>
                    <LinhaFicha p={ficha.get(r.patient_a)} />
                  </li>
                  <li>
                    <LinhaFicha p={ficha.get(r.patient_b)} />
                  </li>
                </ul>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Formulario acao={unirGrupo} ocultos={{ ids: `${r.patient_a},${r.patient_b}` }} className="flex flex-col gap-1">
                    <BotaoEnviar discreto>Unir</BotaoEnviar>
                  </Formulario>
                  <Formulario acao={manterSeparadas} ocultos={{ a: r.patient_a, b: r.patient_b }} className="flex flex-col gap-1">
                    <BotaoEnviar discreto>Manter separadas</BotaoEnviar>
                  </Formulario>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      <Cartao titulo="Junções recentes">
        {juncoes.length === 0 ? (
          <Vazio>Nenhuma junção.</Vazio>
        ) : (
          <ul className="flex flex-col gap-2 text-sm">
            {juncoes.map((j) => (
              <li key={j.id} className="flex flex-wrap items-center gap-2">
                <span className="text-marca-azul">
                  {nomesAbsorvidas.get(j.absorbed_id) ?? "Ficha"} → {ficha.get(j.survivor_id)?.full_name ?? "ficha que ficou"}
                </span>
                <span className="text-xs text-marca-azul-medio">
                  {j.reason} · {formatarDataHora(j.created_at, fuso)}
                </span>
                <Formulario acao={desfazer} ocultos={{ juncao: j.id }} className="flex flex-col gap-1">
                  <BotaoEnviar discreto>Desfazer</BotaoEnviar>
                </Formulario>
              </li>
            ))}
          </ul>
        )}
      </Cartao>
    </div>
  );
}

export default function Duplicadas() {
  return (
    <Suspense fallback={<Carregando />}>
      <DuplicadasConteudo />
    </Suspense>
  );
}

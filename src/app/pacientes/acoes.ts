"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { textoDoContato, validarContato } from "@/domain/contato";
import { decidirContatoNovo, simularJuncao } from "@/domain/identidade";
import { podeAcessar, podeVerPaciente } from "@/domain/recorte";
import type { MembroEquipe, ModoIdentidade, Paciente } from "@/domain/tipos";
import { COLUNAS, paraPaciente } from "@/data/linhas";
import { registrarAuditoria } from "@/server/auditoria";
import {
  desfazerJuncao,
  fichasParaIdentidade,
  lerRevisoes,
  paresSeparados,
  unirFichas,
} from "@/server/identidade";
import { exigirMembroAtivo, type Ambiente } from "@/server/sessao";
import type { EstadoForm } from "../_componentes/formulario";

type Ctx = Ambiente & { membro: MembroEquipe };

const SEM_PERMISSAO: EstadoForm = { erro: "Você não tem permissão para isso." };
const FALHOU: EstadoForm = { erro: "Não deu certo agora. Tente de novo em instantes." };

function campo(dados: FormData, nome: string): string {
  const v = dados.get(nome);
  return typeof v === "string" ? v : "";
}

async function negar(ctx: Ctx, alvo: string): Promise<EstadoForm> {
  await registrarAuditoria(ctx.banco, { organizationId: ctx.org.id, actorId: ctx.membro.id, action: "acesso_negado", targetType: alvo, outcome: `perfil ${ctx.membro.role}` });
  return SEM_PERMISSAO;
}

async function lerFicha(ctx: Ctx, id: string): Promise<Paciente | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await ctx.banco.from("patients").select(COLUNAS.patients).eq("organization_id", ctx.org.id).eq("id", id).maybeSingle();
  if (error || !data) return null;
  return paraPaciente(data as unknown as Record<string, unknown>);
}

async function anotar(ctx: Ctx, pacienteId: string, kind: string, summary: string): Promise<void> {
  const { error } = await ctx.banco.from("timeline_events").insert({
    organization_id: ctx.org.id,
    patient_id: pacienteId,
    kind,
    summary,
    actor_id: ctx.membro.id,
  });
  if (error) throw new Error(`Falha ao gravar a linha do tempo (código ${error.code ?? "desconhecido"}).`);
}

/** Novo contato: reaproveita a ficha quando há exatamente uma igual (e-mail, depois telefone). */
export async function novoContato(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const ctx = await exigirMembroAtivo();
  if (!ctx) return SEM_PERMISSAO;
  if (!podeAcessar(ctx.membro.role, "pacientes")) return negar(ctx, "pacientes");

  const v = validarContato({ nome: campo(dados, "nome"), telefone: campo(dados, "telefone"), email: campo(dados, "email"), forma: campo(dados, "forma") }, ctx.org.default_area_code);
  if (!v.ok) return { erro: v.erro };

  // Médico cadastra só para si. Gestor e recepção escolhem o médico (ou nenhum).
  let medico: string | null = null;
  if (ctx.membro.role === "medico") {
    medico = ctx.membro.doctor_id;
  } else {
    const escolhido = campo(dados, "medico");
    if (escolhido) {
      const { data } = await ctx.banco.from("doctors").select("id").eq("organization_id", ctx.org.id).eq("id", escolhido).is("deleted_at", null).maybeSingle();
      if (!data) return { erro: "Médico não encontrado." };
      medico = escolhido;
    }
  }

  let destino: string;
  try {
    const fichas = await fichasParaIdentidade(ctx.banco, ctx.org.id);
    const decisao = decidirContatoNovo(fichas, v.contato);

    if (decisao.tipo === "reaproveitar") {
      const existente = await lerFicha(ctx, decisao.id);
      if (!existente) return FALHOU;
      if (!podeVerPaciente(ctx.membro, existente)) {
        return { erro: "Já existe uma ficha com este e-mail ou telefone, de outro médico. Peça à recepção para conferir." };
      }
      // Completa só o que a ficha não tinha. Nome nunca é trocado aqui.
      const completar: { phone_e164?: string; email_key?: string; updated_at?: string } = {};
      if (!existente.phone_e164 && v.contato.phone_e164) completar.phone_e164 = v.contato.phone_e164;
      if (!existente.email_key && v.contato.email_key) completar.email_key = v.contato.email_key;
      if (Object.keys(completar).length > 0) {
        completar.updated_at = new Date().toISOString();
        const { error } = await ctx.banco.from("patients").update(completar).eq("organization_id", ctx.org.id).eq("id", existente.id);
        if (error) return FALHOU;
      }
      await anotar(ctx, existente.id, "contato", "Novo contato recebido. A ficha já existia e foi reaproveitada.");
      destino = `/pacientes/${existente.id}?aviso=existente`;
    } else {
      const { data, error } = await ctx.banco
        .from("patients")
        .insert({
          organization_id: ctx.org.id,
          full_name: v.contato.full_name,
          phone_e164: v.contato.phone_e164,
          email_key: v.contato.email_key,
          payer: v.contato.payer,
          origin: "Manual",
          doctor_id: medico,
          owner_id: ctx.membro.id,
        })
        .select("id")
        .single();
      if (error || !data) return FALHOU;
      const novoId = data.id as string;
      await anotar(ctx, novoId, "contato", "Ficha criada.");
      if (decisao.tipo === "ambigua") {
        // Mais de uma ficha parecida: a pessoa decide na fila de revisão.
        const { error: e2 } = await ctx.banco.from("identity_reviews").insert(
          decisao.ids.map((outro) => ({ organization_id: ctx.org.id, patient_a: novoId, patient_b: outro, reason: "contato novo igual a mais de uma ficha", status: "pendente" })),
        );
        if (e2) return FALHOU;
        destino = `/pacientes/${novoId}?aviso=ambigua`;
      } else {
        destino = `/pacientes/${novoId}?aviso=nova`;
      }
    }
  } catch {
    return FALHOU;
  }
  revalidatePath("/pacientes");
  redirect(destino);
}

/** Edição do contato na ficha (nome, telefone, e-mail, forma de atendimento). */
export async function editarContato(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const ctx = await exigirMembroAtivo();
  if (!ctx) return SEM_PERMISSAO;
  const ficha = await lerFicha(ctx, campo(dados, "paciente"));
  if (!ficha || !podeVerPaciente(ctx.membro, ficha)) return negar(ctx, "paciente");

  const v = validarContato({ nome: campo(dados, "nome"), telefone: campo(dados, "telefone"), email: campo(dados, "email"), forma: campo(dados, "forma") }, ctx.org.default_area_code);
  if (!v.ok) return { erro: v.erro };

  // Lista explícita de campos: nunca o objeto inteiro que veio do navegador.
  const { error } = await ctx.banco
    .from("patients")
    .update({ full_name: v.contato.full_name, phone_e164: v.contato.phone_e164, email_key: v.contato.email_key, payer: v.contato.payer, updated_at: new Date().toISOString() })
    .eq("organization_id", ctx.org.id)
    .eq("id", ficha.id);
  if (error) return FALHOU;
  await anotar(ctx, ficha.id, "contato", "Dados de contato atualizados.");

  // Avisa se o novo contato bate com outra ficha (a regra de junção cuida depois).
  let aviso = "";
  try {
    const outras = (await fichasParaIdentidade(ctx.banco, ctx.org.id)).filter((f) => f.id !== ficha.id);
    if (decidirContatoNovo(outras, v.contato).tipo !== "nova") {
      aviso = " Atenção: outra ficha tem o mesmo e-mail ou telefone. Ela aparece em Duplicadas.";
    }
  } catch {
    // Só um aviso: a edição já foi gravada.
  }
  revalidatePath(`/pacientes/${ficha.id}`);
  revalidatePath("/pacientes");
  return { ok: `Contato salvo.${aviso}` };
}

/** "Registrar contato": ligação, mensagem ou recado na linha do tempo. */
export async function registrarContato(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const ctx = await exigirMembroAtivo();
  if (!ctx) return SEM_PERMISSAO;
  const ficha = await lerFicha(ctx, campo(dados, "paciente"));
  if (!ficha || !podeVerPaciente(ctx.membro, ficha)) return negar(ctx, "paciente");
  const t = textoDoContato(campo(dados, "tipo"), campo(dados, "resumo"));
  if (!t.ok) return { erro: t.erro };
  try {
    await anotar(ctx, ficha.id, "contato", t.texto);
  } catch {
    return FALHOU;
  }
  revalidatePath(`/pacientes/${ficha.id}`);
  return { ok: "Contato registrado." };
}

/** Desfazer: quem vê a ficha que ficou pode desfazer a junção. */
export async function desfazer(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const ctx = await exigirMembroAtivo();
  if (!ctx) return SEM_PERMISSAO;
  const juncaoId = campo(dados, "juncao");
  if (!/^[0-9a-f-]{36}$/i.test(juncaoId)) return SEM_PERMISSAO;
  const { data: j } = await ctx.banco.from("patient_merges").select("survivor_id").eq("organization_id", ctx.org.id).eq("id", juncaoId).maybeSingle();
  const ficha = j ? await lerFicha(ctx, j.survivor_id as string) : null;
  if (!ficha || !podeVerPaciente(ctx.membro, ficha)) return negar(ctx, "juncao");

  try {
    const r = await desfazerJuncao(ctx.banco, { orgId: ctx.org.id, juncao: juncaoId, autor: ctx.membro.id });
    if (r === "mais_recente_primeiro") return { erro: "Esta ficha foi unida a outra depois. Desfaça primeiro a junção mais recente." };
    if (r === "invalida") return { erro: "Esta junção já foi desfeita." };
    await registrarAuditoria(ctx.banco, { organizationId: ctx.org.id, actorId: ctx.membro.id, action: "juncao_desfeita", targetType: "juncao", targetId: juncaoId, outcome: "fichas separadas e marcadas para manter separadas" });
  } catch {
    return FALHOU;
  }
  revalidatePath("/pacientes", "layout");
  return { ok: "Junção desfeita. As duas fichas voltaram e ficaram marcadas para não se unirem de novo." };
}

async function exigirDuplicadas(): Promise<Ctx | EstadoForm> {
  const ctx = await exigirMembroAtivo();
  if (!ctx) return SEM_PERMISSAO;
  if (!podeAcessar(ctx.membro.role, "duplicadas")) return negar(ctx, "duplicadas");
  return ctx;
}

/** Une uma lista de fichas na mais antiga. */
async function unirLista(ctx: Ctx, idsOrdenados: string[], motivo: string): Promise<number> {
  const [sobrevivente, ...absorvidas] = idsOrdenados;
  for (const absorvida of absorvidas) {
    await unirFichas(ctx.banco, { orgId: ctx.org.id, sobrevivente, absorvida, motivo, autor: ctx.membro.id });
  }
  return absorvidas.length;
}

/** Modo "aplicar": une todos os grupos que a regra resolve sozinha. */
export async function aplicarJuncoes(): Promise<EstadoForm> {
  const ctx = await exigirDuplicadas();
  if (!("membro" in ctx)) return ctx;
  if (ctx.org.identity_mode !== "aplicar") return { erro: "A regra não está no modo aplicar. O gestor muda o modo nesta página." };
  let unidas = 0;
  try {
    const revisoes = await lerRevisoes(ctx.banco, ctx.org.id);
    const sim = simularJuncao(await fichasParaIdentidade(ctx.banco, ctx.org.id), paresSeparados(revisoes));
    for (const g of sim.automaticos) unidas += await unirLista(ctx, g.ids, "mesmo e-mail ou telefone");
    await registrarAuditoria(ctx.banco, { organizationId: ctx.org.id, actorId: ctx.membro.id, action: "juncao", targetType: "regra", outcome: `${unidas} fichas unidas em ${sim.automaticos.length} grupos` });
  } catch {
    revalidatePath("/pacientes", "layout");
    return { erro: `Parou no meio: ${unidas} fichas foram unidas. Tente de novo para terminar.` };
  }
  revalidatePath("/pacientes", "layout");
  return { ok: unidas === 0 ? "Nada para unir." : `${unidas} fichas unidas. Cada uma pode ser desfeita.` };
}

/** Revisão humana: une o grupo mostrado (a pessoa decidiu). */
export async function unirGrupo(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const ctx = await exigirDuplicadas();
  if (!("membro" in ctx)) return ctx;
  const pedidos = campo(dados, "ids").split(",").filter(Boolean);
  if (pedidos.length < 2 || pedidos.length > 20) return { erro: "Grupo inválido." };
  try {
    // Confere no banco: fichas ativas desta clínica; a mais antiga fica.
    const fichas = (await fichasParaIdentidade(ctx.banco, ctx.org.id)).filter((f) => pedidos.includes(f.id));
    if (fichas.length !== new Set(pedidos).size) return { erro: "Alguma ficha deste grupo já mudou. Recarregue a página." };
    fichas.sort((a, b) => (a.created_at === b.created_at ? (a.id < b.id ? -1 : 1) : a.created_at < b.created_at ? -1 : 1));
    const ids = fichas.map((f) => f.id);
    const n = await unirLista(ctx, ids, "decisão na fila de revisão");
    // Pendências da fila entre essas fichas ficam resolvidas como "unir".
    await ctx.banco.from("identity_reviews").update({ status: "unir" }).eq("organization_id", ctx.org.id).eq("status", "pendente").in("patient_a", ids).in("patient_b", ids);
    await registrarAuditoria(ctx.banco, { organizationId: ctx.org.id, actorId: ctx.membro.id, action: "juncao", targetType: "paciente", targetId: ids[0], outcome: `${n} fichas unidas na revisão` });
  } catch {
    revalidatePath("/pacientes", "layout");
    return FALHOU;
  }
  revalidatePath("/pacientes", "layout");
  return { ok: "Fichas unidas na mais antiga." };
}

/** Revisão humana: estas duas fichas são pessoas diferentes. */
export async function manterSeparadas(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const ctx = await exigirDuplicadas();
  if (!("membro" in ctx)) return ctx;
  const a = campo(dados, "a");
  const b = campo(dados, "b");
  const [fa, fb] = await Promise.all([lerFicha(ctx, a), lerFicha(ctx, b)]);
  if (!fa || !fb || a === b) return { erro: "Fichas inválidas." };
  const pendente = await ctx.banco.from("identity_reviews").update({ status: "manter_separado" }).eq("organization_id", ctx.org.id).eq("status", "pendente").or(`and(patient_a.eq.${a},patient_b.eq.${b}),and(patient_a.eq.${b},patient_b.eq.${a})`).select("id");
  if (pendente.error) return FALHOU;
  if ((pendente.data ?? []).length === 0) {
    const { error } = await ctx.banco.from("identity_reviews").insert({ organization_id: ctx.org.id, patient_a: a, patient_b: b, reason: "decisão na fila de revisão", status: "manter_separado" });
    if (error) return FALHOU;
  }
  revalidatePath("/pacientes", "layout");
  return { ok: "Marcadas para manter separadas." };
}

/** Só o gestor muda o modo da regra e o DDD padrão. */
export async function salvarRegraIdentidade(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const ctx = await exigirMembroAtivo();
  if (!ctx) return SEM_PERMISSAO;
  if (ctx.membro.role !== "gestor") return negar(ctx, "regra_identidade");
  const modo = campo(dados, "modo") as ModoIdentidade;
  if (!["simular", "aplicar", "desligada"].includes(modo)) return { erro: "Modo inválido." };
  const ddd = campo(dados, "ddd").replace(/\D/g, "");
  if (!/^[1-9][1-9]$/.test(ddd)) return { erro: "O DDD tem dois números, como 61." };
  const { error } = await ctx.banco.from("organizations").update({ identity_mode: modo, default_area_code: ddd }).eq("id", ctx.org.id);
  if (error) return FALHOU;
  await registrarAuditoria(ctx.banco, { organizationId: ctx.org.id, actorId: ctx.membro.id, action: "identidade_config", targetType: "organizacao", outcome: `modo ${modo}, DDD ${ddd}` });
  revalidatePath("/pacientes", "layout");
  return { ok: "Regra salva." };
}

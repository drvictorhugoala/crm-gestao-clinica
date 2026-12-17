/**
 * Importação de pacientes de planilha (skill importar-pacientes).
 *
 * Passo 1, ver as colunas (não mostra nenhum dado de paciente):
 *   npm run importar -- --arquivo "/caminho/pacientes.csv"
 * Passo 2, simular (não grava nada):
 *   npm run importar -- --arquivo "..." --mapa "nome=Nome,telefone=Celular,email=E-mail,forma=Convênio,medico=Médico"
 * Passo 3, importar de verdade (só depois do OK da simulação):
 *   o mesmo comando, com --aplicar no fim.
 *
 * A planilha fica no computador: nunca é enviada para a conversa. Salve-a
 * como CSV (no Excel: Salvar como > CSV). Só entram nome, telefone, e-mail,
 * forma de atendimento e médico; CPF, endereço e colunas clínicas são ignorados.
 * O terminal mostra só números.
 */
import { existsSync, readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { COLUNAS_ORGANIZACAO, paraOrganizacao } from "../src/data/linhas";
import { lerCsv, planejarImportacao, resumoDoPlano, type MapaColunas } from "../src/domain/importacao";
import type { FichaIdentidade } from "../src/domain/identidade";
import { lerConfiguracao } from "../src/server/config";

const LOTE = 200;
const ORIGEM = "Importação";
const FONTE = "importacao";

function argumento(nome: string): string | null {
  const i = process.argv.indexOf(`--${nome}`);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : null;
}

function sair(mensagem: string): never {
  console.error(mensagem);
  process.exit(1);
}

function lerMapa(texto: string, colunas: string[]): MapaColunas {
  const mapa: Record<string, string> = {};
  for (const par of texto.split(",")) {
    const [campo, ...resto] = par.split("=");
    const coluna = resto.join("=").trim();
    const c = campo.trim();
    if (!["nome", "telefone", "email", "forma", "medico"].includes(c)) sair(`Campo desconhecido no mapa: ${c}. Use nome, telefone, email, forma ou medico.`);
    if (!colunas.includes(coluna)) sair(`A coluna "${coluna}" não existe na planilha.`);
    mapa[c] = coluna;
  }
  if (!mapa.nome) sair("O mapa precisa dizer qual coluna é o nome (nome=...).");
  return mapa as unknown as MapaColunas;
}

async function main() {
  const arquivo = argumento("arquivo");
  if (!arquivo || !existsSync(arquivo)) sair("Diga o arquivo: --arquivo \"/caminho/pacientes.csv\"");
  const { colunas, linhas } = lerCsv(readFileSync(arquivo, "utf8"));

  const mapaTexto = argumento("mapa");
  if (!mapaTexto) {
    console.log(`Colunas da planilha: ${colunas.map((c) => `"${c}"`).join(", ")}`);
    console.log(`Linhas: ${linhas.length}`);
    console.log("Próximo passo: diga qual coluna é cada campo com --mapa (veja o topo deste arquivo).");
    return;
  }
  const mapa = lerMapa(mapaTexto, colunas);
  const aplicar = process.argv.includes("--aplicar");

  if (existsSync(".env")) process.loadEnvFile(".env");
  const config = lerConfiguracao(process.env);
  if (!config) sair("Configuração incompleta: confira o arquivo .env.");
  const banco = createClient(config.url, config.chaveSecreta, { db: { schema: "crm" }, auth: { persistSession: false, autoRefreshToken: false } });

  const { data: orgLinha, error: eOrg } = await banco.from("organizations").select(COLUNAS_ORGANIZACAO).eq("slug", config.organizacao).maybeSingle();
  if (eOrg || !orgLinha) sair("Clínica não encontrada. Confira CRM_ORGANIZACAO_SLUG no .env.");
  const org = paraOrganizacao(orgLinha as unknown as Record<string, unknown>);

  const existentes: FichaIdentidade[] = [];
  for (let p = 0; ; p++) {
    const { data, error } = await banco.from("patients").select("id, phone_e164, email_key, created_at").eq("organization_id", org.id).is("deleted_at", null).is("absorbed_at", null).order("id").range(p * 1000, p * 1000 + 999);
    if (error) sair(`Falha ao ler as fichas (código ${error.code}).`);
    existentes.push(...(data ?? []).map((l) => ({ id: l.id, phone_e164: l.phone_e164, email_key: l.email_key, created_at: new Date(l.created_at).toISOString() })));
    if (!data || data.length < 1000) break;
  }
  const { data: medicos, error: eMed } = await banco.from("doctors").select("id, name").eq("organization_id", org.id).is("deleted_at", null);
  if (eMed) sair(`Falha ao ler os médicos (código ${eMed.code}).`);

  const plano = planejarImportacao(linhas, mapa, existentes, (medicos ?? []).map((m) => ({ id: m.id, nome: m.name })), org.default_area_code);

  // Linhas já importadas antes (mesma chave) não entram de novo.
  const jaImportadas = new Set<string>();
  for (let i = 0; i < plano.novas.length; i += LOTE) {
    const chaves = plano.novas.slice(i, i + LOTE).map((n) => n.chave);
    const { data, error } = await banco.from("patient_sources").select("external_id").eq("organization_id", org.id).eq("source", FONTE).in("external_id", chaves);
    if (error) sair(`Falha ao conferir importações anteriores (código ${error.code}).`);
    for (const l of data ?? []) jaImportadas.add(l.external_id);
  }
  const novas = plano.novas.filter((n) => !jaImportadas.has(n.chave));

  console.log(aplicar ? "IMPORTAÇÃO" : "SIMULAÇÃO (nada foi gravado)");
  for (const linha of resumoDoPlano({ ...plano, novas }, linhas.length)) console.log(`- ${linha}`);
  if (jaImportadas.size > 0) console.log(`- Linhas já importadas antes (não entram de novo): ${jaImportadas.size}`);
  if (!aplicar) {
    console.log("Se os números estiverem certos, rode o mesmo comando com --aplicar no fim.");
    return;
  }

  let criadas = 0;
  for (let i = 0; i < novas.length; i += LOTE) {
    const lote = novas.slice(i, i + LOTE);
    const { data, error } = await banco
      .from("patients")
      .insert(lote.map((n) => ({ organization_id: org.id, full_name: n.full_name, phone_e164: n.phone_e164, email_key: n.email_key, payer: n.payer, origin: ORIGEM, doctor_id: n.doctor_id })))
      .select("id");
    if (error || !data) sair(`Parou no lote ${i / LOTE + 1} (código ${error?.code}). ${criadas} fichas já criadas; rodar de novo não as duplica.`);
    const ids = data.map((l) => l.id as string);
    const { error: eFonte } = await banco.from("patient_sources").insert(lote.map((n, k) => ({ organization_id: org.id, patient_id: ids[k], source: FONTE, external_id: n.chave })));
    if (eFonte) sair(`Falha ao registrar a origem (código ${eFonte.code}).`);
    await banco.from("timeline_events").insert(ids.map((id) => ({ organization_id: org.id, patient_id: id, kind: "contato", summary: "Ficha importada da planilha." })));
    criadas += ids.length;
  }

  let completadas = 0;
  for (const a of plano.atualizadas) {
    // Só preenche o que está vazio na ficha (lista explícita de campos).
    if (a.phone_e164) {
      const { data } = await banco.from("patients").update({ phone_e164: a.phone_e164, updated_at: new Date().toISOString() }).eq("organization_id", org.id).eq("id", a.id).is("phone_e164", null).select("id");
      completadas += data?.length ?? 0;
    }
    if (a.email_key) {
      const { data } = await banco.from("patients").update({ email_key: a.email_key, updated_at: new Date().toISOString() }).eq("organization_id", org.id).eq("id", a.id).is("email_key", null).select("id");
      completadas += data?.length ?? 0;
    }
  }

  await banco.from("audit_events").insert({ organization_id: org.id, actor_id: null, action: "importacao", target_type: "pacientes", outcome: `${criadas} fichas criadas, ${completadas} campos completados, ${plano.revisao} para revisão` });
  console.log(`Pronto: ${criadas} fichas criadas e ${completadas} campos completados em fichas que já existiam.`);
  console.log("Depois da importação, abra Pacientes > Duplicadas e rode a junção em simular e depois em aplicar.");
}

main().catch(() => sair("A importação parou por um erro inesperado. Nenhum dado de paciente foi mostrado."));

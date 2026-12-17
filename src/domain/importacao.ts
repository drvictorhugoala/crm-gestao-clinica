/**
 * Importação de pacientes de planilha (skill importar-pacientes).
 * Só entram nome, telefone, e-mail, forma de atendimento e médico. CPF,
 * endereço e qualquer coluna clínica são ignorados: nem são lidos no plano.
 * Funções puras: quem lê o arquivo e grava no banco é o script.
 */
import { createHash } from "node:crypto";
import { validarContato } from "./contato";
import { decidirContatoNovo, semAcento, type FichaIdentidade } from "./identidade";
import type { Medico } from "./tipos";

/** Lê CSV (separador ; ou , detectado na primeira linha), com aspas. */
export function lerCsv(texto: string): { colunas: string[]; linhas: Record<string, string>[] } {
  const semBom = texto.replace(/^﻿/, "");
  const primeira = semBom.split(/\r?\n/, 1)[0] ?? "";
  const sep = (primeira.match(/;/g)?.length ?? 0) >= (primeira.match(/,/g)?.length ?? 0) ? ";" : ",";

  const registros: string[][] = [];
  let campo = "";
  let registro: string[] = [];
  let aspas = false;
  for (let i = 0; i < semBom.length; i++) {
    const c = semBom[i];
    if (aspas) {
      if (c === '"' && semBom[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) {
      registro.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && semBom[i + 1] === "\n") i++;
      registro.push(campo);
      registros.push(registro);
      registro = [];
      campo = "";
    } else campo += c;
  }
  if (campo !== "" || registro.length > 0) {
    registro.push(campo);
    registros.push(registro);
  }
  const naoVazios = registros.filter((r) => r.some((v) => v.trim() !== ""));
  const colunas = (naoVazios[0] ?? []).map((c) => c.trim());
  const linhas = naoVazios.slice(1).map((r) => Object.fromEntries(colunas.map((c, i) => [c, (r[i] ?? "").trim()])));
  return { colunas, linhas };
}

/** De-para: qual coluna da planilha vira cada campo do CRM. */
export interface MapaColunas {
  nome: string;
  telefone?: string;
  email?: string;
  forma?: string;
  medico?: string;
}

export interface FichaImportada {
  /** Chave da linha (para não importar duas vezes a mesma linha). */
  chave: string;
  full_name: string;
  phone_e164: string | null;
  email_key: string | null;
  payer: string;
  doctor_id: string | null;
}

export interface PlanoImportacao {
  novas: FichaImportada[];
  /** Fichas que já existem e só ganham o que não tinham (telefone ou e-mail). */
  atualizadas: { id: string; phone_e164?: string; email_key?: string; chave: string }[];
  /** Iguais a mais de uma ficha: ficam para revisão humana, não entram. */
  revisao: number;
  /** Linhas sem nome ou com e-mail ilegível: não entram. */
  invalidas: number;
  /** Telefones que não deu para ler: a ficha entra sem telefone. */
  telefonesIlegiveis: number;
  /** Médico da planilha que não está cadastrado: a ficha entra sem médico. */
  medicosNaoEncontrados: number;
  /** Linhas iguais a outra linha da mesma planilha (juntadas numa ficha só). */
  repetidasNaPlanilha: number;
}

/** Chave estável de uma linha já normalizada. Não guarda o conteúdo, só o resumo. */
export function chaveDaLinha(f: { full_name: string; phone_e164: string | null; email_key: string | null }): string {
  return createHash("sha256").update(`${semAcento(f.full_name)}|${f.phone_e164 ?? ""}|${f.email_key ?? ""}`).digest("hex").slice(0, 32);
}

export function planejarImportacao(
  linhas: Record<string, string>[],
  mapa: MapaColunas,
  existentes: FichaIdentidade[],
  medicos: Medico[],
  dddPadrao: string,
): PlanoImportacao {
  const plano: PlanoImportacao = { novas: [], atualizadas: [], revisao: 0, invalidas: 0, telefonesIlegiveis: 0, medicosNaoEncontrados: 0, repetidasNaPlanilha: 0 };
  const medicoPorNome = new Map(medicos.map((m) => [semAcento(m.nome).trim(), m.id]));
  const jaAtualizadas = new Map<string, PlanoImportacao["atualizadas"][number]>();
  // Fichas já existentes + as novas desta planilha, para achar repetidas.
  const conhecidas: FichaIdentidade[] = [...existentes];
  const novaPorId = new Map<string, FichaImportada>();

  linhas.forEach((linha, i) => {
    const ler = (coluna?: string) => (coluna ? (linha[coluna] ?? "") : "");
    let v = validarContato({ nome: ler(mapa.nome), telefone: ler(mapa.telefone), email: ler(mapa.email), forma: ler(mapa.forma) }, dddPadrao);
    if (!v.ok && ler(mapa.nome).trim() && ler(mapa.telefone).trim()) {
      // Telefone ilegível não descarta a pessoa: tenta sem o telefone.
      const sem = validarContato({ nome: ler(mapa.nome), telefone: "", email: ler(mapa.email), forma: ler(mapa.forma) }, dddPadrao);
      if (sem.ok) {
        plano.telefonesIlegiveis++;
        v = sem;
      }
    }
    if (!v.ok) {
      plano.invalidas++;
      return;
    }
    const c = v.contato;
    let doctor: string | null = null;
    const nomeMedico = ler(mapa.medico).trim();
    if (nomeMedico) {
      doctor = medicoPorNome.get(semAcento(nomeMedico)) ?? null;
      if (!doctor) plano.medicosNaoEncontrados++;
    }

    const decisao = c.email_key || c.phone_e164 ? decidirContatoNovo(conhecidas, c) : ({ tipo: "nova" } as const);
    if (decisao.tipo === "ambigua") {
      plano.revisao++;
      return;
    }
    if (decisao.tipo === "reaproveitar") {
      const nova = novaPorId.get(decisao.id);
      if (nova) {
        // Repetida na própria planilha: completa a ficha nova.
        plano.repetidasNaPlanilha++;
        nova.phone_e164 ??= c.phone_e164;
        nova.email_key ??= c.email_key;
        const k = conhecidas.find((f) => f.id === decisao.id)!;
        k.phone_e164 = nova.phone_e164;
        k.email_key = nova.email_key;
        return;
      }
      const existente = conhecidas.find((f) => f.id === decisao.id)!;
      const atual = jaAtualizadas.get(decisao.id) ?? { id: decisao.id, chave: chaveDaLinha(c) };
      if (!existente.phone_e164 && c.phone_e164) {
        atual.phone_e164 = c.phone_e164;
        existente.phone_e164 = c.phone_e164;
      }
      if (!existente.email_key && c.email_key) {
        atual.email_key = c.email_key;
        existente.email_key = c.email_key;
      }
      jaAtualizadas.set(decisao.id, atual);
      return;
    }
    const ficha: FichaImportada = { chave: chaveDaLinha(c), full_name: c.full_name, phone_e164: c.phone_e164, email_key: c.email_key, payer: c.payer, doctor_id: doctor };
    const idProvisorio = `nova-${i}`;
    novaPorId.set(idProvisorio, ficha);
    conhecidas.push({ id: idProvisorio, phone_e164: c.phone_e164, email_key: c.email_key, created_at: "9999-12-31T00:00:00.000Z" });
    plano.novas.push(ficha);
  });

  plano.atualizadas = [...jaAtualizadas.values()];
  return plano;
}

/** Resumo para mostrar na tela ou no terminal: só números, nenhum dado de paciente. */
export function resumoDoPlano(p: PlanoImportacao, totalLinhas: number): string[] {
  const comMudanca = p.atualizadas.filter((a) => a.phone_e164 || a.email_key).length;
  return [
    `Linhas na planilha: ${totalLinhas}`,
    `Fichas novas: ${p.novas.length}`,
    `Fichas que já existiam: ${p.atualizadas.length} (${comMudanca} ganham telefone ou e-mail que não tinham)`,
    `Para revisão (iguais a mais de uma ficha, não entram): ${p.revisao}`,
    `Linhas repetidas na planilha (viraram uma ficha só): ${p.repetidasNaPlanilha}`,
    `Linhas sem nome ou com e-mail ilegível (não entram): ${p.invalidas}`,
    `Telefones ilegíveis (a ficha entra sem telefone): ${p.telefonesIlegiveis}`,
    `Médicos não cadastrados (a ficha entra sem médico): ${p.medicosNaoEncontrados}`,
  ];
}

/**
 * A regra de identidade: uma pessoa, uma ficha (guia, Parte 4).
 *
 * 1. Mesmo e-mail OU mesmo telefone é a mesma pessoa. O telefone é comparado
 *    com e sem o nono dígito.
 * 2. Nome igual ou parecido NUNCA une fichas.
 * 3. A junção leva tudo para a ficha mais antiga.
 * 4. Vão para revisão humana: grupo com mais de três e-mails ou mais de três
 *    telefones diferentes, e grupo com um par marcado "manter separado".
 * 5. Três modos: simular, aplicar e desligada.
 *
 * Funções puras: não acessam o banco.
 */
import { normalizarEmail } from "./equipe";
import { pareceTelefone, normalizarTelefone, variantesTelefone } from "./telefone";
import type { Paciente } from "./tipos";

/** O mínimo de uma ficha que a regra precisa ver. */
export type FichaIdentidade = Pick<Paciente, "id" | "phone_e164" | "email_key" | "created_at">;

/** Acima deste número de e-mails (ou de telefones) diferentes, o grupo vai para revisão. */
export const LIMITE_CONTATOS_DIFERENTES = 3;

/** Chave do par, na mesma ordem dos dois lados. */
export function chaveDoPar(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function chavesDeContato(f: Pick<FichaIdentidade, "phone_e164" | "email_key">): string[] {
  const chaves: string[] = [];
  if (f.email_key) chaves.push(`e:${normalizarEmail(f.email_key)}`);
  for (const v of variantesTelefone(f.phone_e164)) chaves.push(`t:${v}`);
  return chaves;
}

export type DecisaoContato =
  | { tipo: "nova" }
  | { tipo: "reaproveitar"; id: string }
  | { tipo: "ambigua"; ids: string[] };

/**
 * Contato novo: procura primeiro pelo e-mail, depois pelo telefone.
 * Reaproveita a ficha só quando há exatamente uma candidata.
 */
export function decidirContatoNovo(
  fichas: FichaIdentidade[],
  contato: { email_key: string | null; phone_e164: string | null },
): DecisaoContato {
  const decidir = (ids: string[]): DecisaoContato | null => {
    if (ids.length === 1) return { tipo: "reaproveitar", id: ids[0] };
    if (ids.length > 1) return { tipo: "ambigua", ids: [...ids].sort() };
    return null;
  };
  if (contato.email_key) {
    const email = normalizarEmail(contato.email_key);
    const r = decidir(fichas.filter((f) => f.email_key && normalizarEmail(f.email_key) === email).map((f) => f.id));
    if (r) return r;
  }
  if (contato.phone_e164) {
    const procurados = new Set(variantesTelefone(contato.phone_e164));
    const r = decidir(fichas.filter((f) => f.phone_e164 && procurados.has(f.phone_e164)).map((f) => f.id));
    if (r) return r;
  }
  return { tipo: "nova" };
}

export interface GrupoDuplicado {
  /** Ids em ordem: a primeira é a mais antiga (a que fica). */
  ids: string[];
  revisao: boolean;
  motivo: string | null;
}

function maisAntigaPrimeiro(a: FichaIdentidade, b: FichaIdentidade): number {
  return a.created_at === b.created_at ? (a.id < b.id ? -1 : 1) : a.created_at < b.created_at ? -1 : 1;
}

/**
 * Agrupa as fichas que são a mesma pessoa. Pares marcados "manter separado"
 * não se ligam diretamente; se acabarem no mesmo grupo por outro caminho,
 * o grupo vai para revisão.
 */
export function agruparDuplicadas(fichas: FichaIdentidade[], separados: ReadonlySet<string> = new Set()): GrupoDuplicado[] {
  const pai = new Map<string, string>();
  const raiz = (id: string): string => {
    let r = id;
    while (pai.get(r) !== r) r = pai.get(r)!;
    let x = id;
    while (pai.get(x) !== r) {
      const prox = pai.get(x)!;
      pai.set(x, r);
      x = prox;
    }
    return r;
  };
  for (const f of fichas) pai.set(f.id, f.id);

  const porChave = new Map<string, string[]>();
  for (const f of fichas) {
    for (const c of chavesDeContato(f)) {
      const lista = porChave.get(c) ?? [];
      if (!lista.includes(f.id)) lista.push(f.id);
      porChave.set(c, lista);
    }
  }
  for (const ids of porChave.values()) {
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        if (!separados.has(chaveDoPar(ids[i], ids[j]))) pai.set(raiz(ids[i]), raiz(ids[j]));
      }
    }
  }

  const grupos = new Map<string, FichaIdentidade[]>();
  for (const f of fichas) {
    const r = raiz(f.id);
    grupos.set(r, [...(grupos.get(r) ?? []), f]);
  }

  const resultado: GrupoDuplicado[] = [];
  for (const membros of grupos.values()) {
    if (membros.length < 2) continue;
    membros.sort(maisAntigaPrimeiro);
    const ids = membros.map((m) => m.id);
    const emails = new Set(membros.filter((m) => m.email_key).map((m) => normalizarEmail(m.email_key!)));
    const telefones = new Set(membros.filter((m) => m.phone_e164).map((m) => variantesTelefone(m.phone_e164).sort()[0]));
    let motivo: string | null = null;
    if (ids.some((a, i) => ids.slice(i + 1).some((b) => separados.has(chaveDoPar(a, b))))) {
      motivo = "Tem um par marcado para manter separado.";
    } else if (emails.size > LIMITE_CONTATOS_DIFERENTES) {
      motivo = `Mais de ${LIMITE_CONTATOS_DIFERENTES} e-mails diferentes.`;
    } else if (telefones.size > LIMITE_CONTATOS_DIFERENTES) {
      motivo = `Mais de ${LIMITE_CONTATOS_DIFERENTES} telefones diferentes.`;
    }
    resultado.push({ ids, revisao: motivo !== null, motivo });
  }
  return resultado.sort((a, b) => (a.ids[0] < b.ids[0] ? -1 : 1));
}

export interface Simulacao {
  /** Grupos que a regra une sozinha. */
  automaticos: GrupoDuplicado[];
  /** Grupos que esperam uma pessoa decidir. */
  revisao: GrupoDuplicado[];
  /** Quantas fichas sumiriam das listas (unidas à mais antiga). */
  fichasAbsorvidas: number;
}

export function simularJuncao(fichas: FichaIdentidade[], separados: ReadonlySet<string> = new Set()): Simulacao {
  const grupos = agruparDuplicadas(fichas, separados);
  const automaticos = grupos.filter((g) => !g.revisao);
  return {
    automaticos,
    revisao: grupos.filter((g) => g.revisao),
    fichasAbsorvidas: automaticos.reduce((n, g) => n + g.ids.length - 1, 0),
  };
}

/** Busca da tela Pacientes: telefone pelas variantes; o resto por nome ou e-mail. */
export function buscarFichas<T extends Pick<Paciente, "full_name" | "phone_e164" | "email_key">>(
  fichas: T[],
  termo: string,
  dddPadrao: string,
): T[] {
  const t = termo.trim();
  if (!t) return fichas;
  if (pareceTelefone(t)) {
    const n = normalizarTelefone(t, dddPadrao);
    if (n.ok) {
      const procurados = new Set(variantesTelefone(n.e164));
      return fichas.filter((f) => f.phone_e164 && procurados.has(f.phone_e164));
    }
    // Pedaço de número: procura os dígitos dentro do telefone guardado.
    const digitos = t.replace(/\D/g, "");
    return fichas.filter((f) => f.phone_e164?.replace(/\D/g, "").includes(digitos));
  }
  if (t.includes("@")) {
    const e = normalizarEmail(t);
    return fichas.filter((f) => f.email_key && normalizarEmail(f.email_key).includes(e));
  }
  const alvo = semAcento(t);
  return fichas.filter((f) => semAcento(f.full_name).includes(alvo));
}

export function semAcento(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");
}

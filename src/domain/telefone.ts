/**
 * Função ÚNICA de telefone do sistema (regra 4): todo o sistema usa estas
 * funções para guardar, comparar e buscar telefones.
 *
 * - Guarda no formato internacional (+55 DDD número).
 * - Número sem DDD recebe o DDD padrão da clínica (configurável; hoje 61).
 * - Celular antigo, de 8 dígitos, é guardado já com o nono dígito.
 * - As variantes com e sem o nono dígito servem para achar a mesma pessoa.
 */

export type ResultadoTelefone =
  | { ok: true; e164: string }
  | { ok: false; motivo: "vazio" | "invalido" };

const DDD_VALIDO = /^[1-9][1-9]$/;

/** Guarda o número no formato internacional. */
export function normalizarTelefone(entrada: string | null | undefined, dddPadrao: string): ResultadoTelefone {
  const bruto = (entrada ?? "").trim();
  if (!bruto) return { ok: false, motivo: "vazio" };
  let digitos = bruto.replace(/\D/g, "");
  if (!digitos) return { ok: false, motivo: "invalido" };

  let internacional = bruto.startsWith("+");
  if (!internacional && digitos.startsWith("00")) {
    // 00 + código do país, como se disca do exterior.
    digitos = digitos.slice(2);
    internacional = true;
  }

  if (internacional && !digitos.startsWith("55")) {
    // Número de outro país: só confere o tamanho permitido no padrão internacional.
    return /^[1-9]\d{7,14}$/.test(digitos) ? { ok: true, e164: `+${digitos}` } : { ok: false, motivo: "invalido" };
  }

  let nacional: string;
  if (internacional || (digitos.startsWith("55") && (digitos.length === 12 || digitos.length === 13))) {
    nacional = digitos.slice(2);
  } else {
    nacional = digitos.replace(/^0+/, "");
    // 0 + operadora (2 dígitos) + DDD + número.
    if (nacional.length === 12 || nacional.length === 13) nacional = nacional.slice(2);
  }

  let ddd: string;
  let numero: string;
  if (nacional.length === 8 || nacional.length === 9) {
    if (!DDD_VALIDO.test(dddPadrao)) return { ok: false, motivo: "invalido" };
    ddd = dddPadrao;
    numero = nacional;
  } else if (nacional.length === 10 || nacional.length === 11) {
    ddd = nacional.slice(0, 2);
    numero = nacional.slice(2);
  } else {
    return { ok: false, motivo: "invalido" };
  }
  if (!DDD_VALIDO.test(ddd)) return { ok: false, motivo: "invalido" };

  if (numero.length === 9) {
    if (!numero.startsWith("9")) return { ok: false, motivo: "invalido" }; // celular
  } else if (/^[2-5]/.test(numero)) {
    // Fixo: fica com 8 dígitos.
  } else if (/^[6-9]/.test(numero)) {
    numero = `9${numero}`; // celular antigo: ganha o nono dígito
  } else {
    return { ok: false, motivo: "invalido" };
  }
  return { ok: true, e164: `+55${ddd}${numero}` };
}

/** O mesmo número com e sem o nono dígito (só para celular brasileiro). */
export function variantesTelefone(e164: string | null | undefined): string[] {
  if (!e164) return [];
  const com9 = /^\+55([1-9]{2})9([6-9]\d{7})$/.exec(e164);
  if (com9) return [e164, `+55${com9[1]}${com9[2]}`];
  const sem9 = /^\+55([1-9]{2})([6-9]\d{7})$/.exec(e164);
  if (sem9) return [e164, `+55${sem9[1]}9${sem9[2]}`];
  return [e164];
}

/** O texto digitado tem cara de telefone? (só dígitos e sinais, 8 dígitos ou mais) */
export function pareceTelefone(texto: string): boolean {
  const t = texto.trim();
  if (!/^[\d\s()+.\-]+$/.test(t)) return false;
  return t.replace(/\D/g, "").length >= 8;
}

/** Só para exibir na tela. */
export function formatarTelefone(e164: string | null): string {
  if (!e164) return "sem registro";
  const m = /^\+55(\d{2})(\d{4,5})(\d{4})$/.exec(e164);
  if (!m) return e164;
  return `+55 ${m[1]} ${m[2]}-${m[3]}`;
}

/** Para preencher o campo de edição: (61) 99999-8888. Outro país fica como está. */
export function telefoneParaEdicao(e164: string | null): string {
  if (!e164) return "";
  const m = /^\+55(\d{2})(\d{4,5})(\d{4})$/.exec(e164);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : e164;
}

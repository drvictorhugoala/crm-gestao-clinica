import { describe, expect, it } from "vitest";
import {
  agruparDuplicadas,
  buscarFichas,
  chaveDoPar,
  decidirContatoNovo,
  simularJuncao,
  type FichaIdentidade,
} from "./identidade";

// Dados fictícios.
function ficha(id: string, dia: number, phone: string | null, email: string | null, nome = id) {
  return {
    id,
    full_name: nome,
    phone_e164: phone,
    email_key: email,
    created_at: `2026-12-${String(dia).padStart(2, "0")}T12:00:00.000Z`,
  };
}

describe("decidirContatoNovo", () => {
  const fichas: FichaIdentidade[] = [
    ficha("a", 1, "+5561999990001", "ana@exemplo.test"),
    ficha("b", 2, "+5561999990002", null),
    ficha("c", 3, "+5561999990003", "dup@exemplo.test"),
    ficha("d", 4, "+5561999990004", "dup@exemplo.test"),
  ];

  it("acha pelo e-mail, sem diferença de maiúsculas", () => {
    expect(decidirContatoNovo(fichas, { email_key: " ANA@exemplo.test ", phone_e164: null })).toEqual({ tipo: "reaproveitar", id: "a" });
  });

  it("sem e-mail igual, acha pelo telefone com ou sem o nono dígito", () => {
    expect(decidirContatoNovo(fichas, { email_key: "outro@exemplo.test", phone_e164: "+556199990002" })).toEqual({ tipo: "reaproveitar", id: "b" });
  });

  it("mais de uma candidata: não reaproveita", () => {
    expect(decidirContatoNovo(fichas, { email_key: "dup@exemplo.test", phone_e164: null })).toEqual({ tipo: "ambigua", ids: ["c", "d"] });
  });

  it("nada igual: ficha nova", () => {
    expect(decidirContatoNovo(fichas, { email_key: "nova@exemplo.test", phone_e164: "+5561999990099" })).toEqual({ tipo: "nova" });
    expect(decidirContatoNovo(fichas, { email_key: null, phone_e164: null })).toEqual({ tipo: "nova" });
  });
});

describe("agruparDuplicadas (checklist da Etapa 5)", () => {
  it("mesmo telefone e nomes diferentes: uma ficha só", () => {
    const g = agruparDuplicadas([
      ficha("x", 2, "+5561999998888", null, "Ana Souza"),
      ficha("y", 5, "+5561999998888", null, "Ana S. Lima"),
    ]);
    expect(g).toEqual([{ ids: ["x", "y"], revisao: false, motivo: null }]);
  });

  it("mesmo nome e telefones diferentes: duas fichas", () => {
    const g = agruparDuplicadas([
      ficha("x", 2, "+5561999998888", null, "José Pereira"),
      ficha("y", 5, "+5561999997777", null, "José Pereira"),
    ]);
    expect(g).toEqual([]);
  });

  it("celular com e sem o nono dígito é a mesma pessoa", () => {
    const g = agruparDuplicadas([ficha("x", 2, "+5561999998888", null), ficha("y", 5, "+556199998888", null)]);
    expect(g[0].ids).toEqual(["x", "y"]);
  });

  it("a mais antiga fica em primeiro, por qualquer caminho (e-mail ou telefone)", () => {
    const g = agruparDuplicadas([
      ficha("novo", 9, "+5561999990001", null),
      ficha("velho", 1, null, "p@exemplo.test"),
      ficha("meio", 4, "+5561999990001", "p@exemplo.test"),
    ]);
    expect(g).toEqual([{ ids: ["velho", "meio", "novo"], revisao: false, motivo: null }]);
  });

  it("par marcado para manter separado não se une", () => {
    const sep = new Set([chaveDoPar("x", "y")]);
    expect(agruparDuplicadas([ficha("x", 2, "+5561999998888", null), ficha("y", 5, "+5561999998888", null)], sep)).toEqual([]);
  });

  it("par separado que volta a se ligar por outra ficha vai para revisão", () => {
    const sep = new Set([chaveDoPar("x", "y")]);
    const g = agruparDuplicadas(
      [ficha("x", 2, "+5561999998888", null), ficha("y", 5, null, "y@exemplo.test"), ficha("z", 6, "+5561999998888", "y@exemplo.test")],
      sep,
    );
    expect(g[0].revisao).toBe(true);
  });

  it("mais de três e-mails diferentes vai para revisão", () => {
    const tel = "+5561999998888";
    const g = agruparDuplicadas([1, 2, 3, 4].map((i) => ficha(`f${i}`, i, tel, `p${i}@exemplo.test`)));
    expect(g[0].revisao).toBe(true);
    expect(g[0].motivo).toContain("e-mails");
  });

  it("até três e-mails diferentes une sozinho", () => {
    const tel = "+5561999998888";
    const g = agruparDuplicadas([1, 2, 3].map((i) => ficha(`f${i}`, i, tel, `p${i}@exemplo.test`)));
    expect(g[0].revisao).toBe(false);
  });

  it("mais de três telefones diferentes vai para revisão", () => {
    const g = agruparDuplicadas([1, 2, 3, 4].map((i) => ficha(`f${i}`, i, `+55619999900${i}0`, "mesmo@exemplo.test")));
    expect(g[0].revisao).toBe(true);
    expect(g[0].motivo).toContain("telefones");
  });

  it("com e sem nono dígito conta como um telefone só", () => {
    const g = agruparDuplicadas([
      ficha("a", 1, "+5561999998888", "m@exemplo.test"),
      ficha("b", 2, "+556199998888", "m@exemplo.test"),
      ficha("c", 3, "+5561999997777", "m@exemplo.test"),
      ficha("d", 4, "+5561999996666", "m@exemplo.test"),
    ]);
    expect(g[0].revisao).toBe(false);
  });
});

describe("simularJuncao", () => {
  it("conta quantas fichas sumiriam e quantas esperam revisão", () => {
    const tel = "+5561999998888";
    const s = simularJuncao([
      ficha("a", 1, "+5561999990001", null),
      ficha("b", 2, "+5561999990001", null),
      ficha("c", 3, "+5561999990001", null),
      ...[1, 2, 3, 4].map((i) => ficha(`r${i}`, 10 + i, tel, `p${i}@exemplo.test`)),
      ficha("sozinha", 20, "+5561999990009", null),
    ]);
    expect(s.automaticos).toHaveLength(1);
    expect(s.fichasAbsorvidas).toBe(2);
    expect(s.revisao).toHaveLength(1);
  });
});

describe("buscarFichas", () => {
  const fichas = [
    ficha("a", 1, "+5561999998888", "ana@exemplo.test", "Ana Conceição"),
    ficha("b", 2, "+556133334444", null, "Bruno Alves"),
  ];

  it("celular com e sem o nono dígito acha a mesma ficha", () => {
    expect(buscarFichas(fichas, "(61) 99999-8888", "61").map((f) => f.id)).toEqual(["a"]);
    expect(buscarFichas(fichas, "(61) 9999-8888", "61").map((f) => f.id)).toEqual(["a"]);
    expect(buscarFichas(fichas, "9999-8888", "61").map((f) => f.id)).toEqual(["a"]);
  });

  it("nome sem acento e sem maiúscula", () => {
    expect(buscarFichas(fichas, "conceicao", "61").map((f) => f.id)).toEqual(["a"]);
  });

  it("e-mail", () => {
    expect(buscarFichas(fichas, "ANA@", "61").map((f) => f.id)).toEqual(["a"]);
  });

  it("vazio devolve tudo", () => {
    expect(buscarFichas(fichas, "  ", "61")).toHaveLength(2);
  });
});

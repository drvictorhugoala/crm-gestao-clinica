import { describe, expect, it } from "vitest";
import { formatarTelefone, normalizarTelefone, pareceTelefone, telefoneParaEdicao, variantesTelefone } from "./telefone";

const ok = (e164: string) => ({ ok: true, e164 });

describe("normalizarTelefone", () => {
  it("celular com DDD em vários jeitos de escrever vira o mesmo número", () => {
    for (const entrada of ["(61) 99999-8888", "61999998888", "+55 61 99999-8888", "55 61 9 9999 8888", "061999998888", "0055 61 99999-8888"]) {
      expect(normalizarTelefone(entrada, "61")).toEqual(ok("+5561999998888"));
    }
  });

  it("número sem DDD recebe o DDD padrão da clínica", () => {
    expect(normalizarTelefone("99999-8888", "61")).toEqual(ok("+5561999998888"));
    expect(normalizarTelefone("3333-4444", "61")).toEqual(ok("+556133334444"));
    expect(normalizarTelefone("99999-8888", "11")).toEqual(ok("+5511999998888"));
  });

  it("celular antigo de 8 dígitos ganha o nono dígito", () => {
    expect(normalizarTelefone("(61) 9999-8888", "61")).toEqual(ok("+5561999998888"));
    expect(normalizarTelefone("8888-7777", "61")).toEqual(ok("+5561988887777"));
  });

  it("fixo continua com 8 dígitos", () => {
    expect(normalizarTelefone("(61) 3333-4444", "61")).toEqual(ok("+556133334444"));
  });

  it("número com código de operadora", () => {
    expect(normalizarTelefone("0 21 61 99999-8888", "61")).toEqual(ok("+5561999998888"));
  });

  it("número de outro país fica como veio", () => {
    expect(normalizarTelefone("+1 415 555 0100", "61")).toEqual(ok("+14155550100"));
  });

  it("vazio e inválido", () => {
    expect(normalizarTelefone("", "61")).toEqual({ ok: false, motivo: "vazio" });
    expect(normalizarTelefone("   ", "61")).toEqual({ ok: false, motivo: "vazio" });
    expect(normalizarTelefone(null, "61")).toEqual({ ok: false, motivo: "vazio" });
    expect(normalizarTelefone("abc", "61")).toEqual({ ok: false, motivo: "invalido" });
    expect(normalizarTelefone("12345", "61")).toEqual({ ok: false, motivo: "invalido" });
    expect(normalizarTelefone("(10) 99999-8888", "61")).toEqual({ ok: false, motivo: "invalido" });
    expect(normalizarTelefone("(61) 1234-5678", "61")).toEqual({ ok: false, motivo: "invalido" });
    expect(normalizarTelefone("(61) 88888-7777", "61")).toEqual({ ok: false, motivo: "invalido" });
  });

  it("DDD padrão inválido não inventa número", () => {
    expect(normalizarTelefone("99999-8888", "0")).toEqual({ ok: false, motivo: "invalido" });
  });
});

describe("variantesTelefone (nono dígito)", () => {
  it("celular com 9 gera a versão sem 9", () => {
    expect(variantesTelefone("+5561999998888")).toEqual(["+5561999998888", "+556199998888"]);
  });
  it("celular antigo sem 9 gera a versão com 9", () => {
    expect(variantesTelefone("+556199998888")).toEqual(["+556199998888", "+5561999998888"]);
  });
  it("fixo e outro país não têm variante", () => {
    expect(variantesTelefone("+556133334444")).toEqual(["+556133334444"]);
    expect(variantesTelefone("+14155550100")).toEqual(["+14155550100"]);
  });
  it("sem telefone", () => {
    expect(variantesTelefone(null)).toEqual([]);
  });
  it("com e sem o nono dígito se encontram", () => {
    const a = variantesTelefone(normalizarTelefone("(61) 99999-8888", "61").ok ? "+5561999998888" : null);
    expect(a).toContain("+556199998888");
  });
});

describe("pareceTelefone", () => {
  it("reconhece telefone", () => {
    expect(pareceTelefone("(61) 99999-8888")).toBe(true);
    expect(pareceTelefone("9999 8888")).toBe(true);
  });
  it("nome e número curto não são telefone", () => {
    expect(pareceTelefone("Ana Souza")).toBe(false);
    expect(pareceTelefone("8888")).toBe(false);
    expect(pareceTelefone("ana@exemplo.test")).toBe(false);
  });
});

describe("exibição", () => {
  it("formata celular e fixo", () => {
    expect(formatarTelefone("+5511900000001")).toBe("+55 11 90000-0001");
    expect(formatarTelefone("+556133334444")).toBe("+55 61 3333-4444");
    expect(formatarTelefone(null)).toBe("sem registro");
  });
  it("campo de edição", () => {
    expect(telefoneParaEdicao("+5561999998888")).toBe("(61) 99999-8888");
    expect(telefoneParaEdicao("+14155550100")).toBe("+14155550100");
    expect(telefoneParaEdicao(null)).toBe("");
  });
});

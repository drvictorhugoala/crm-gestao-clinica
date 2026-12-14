import { describe, expect, it } from "vitest";
import { textoDoContato, validarContato } from "./contato";

// Dados fictícios.
const base = { nome: "  Ana   Fictícia ", telefone: "99999-8888", email: " ANA@Exemplo.test ", forma: "" };

describe("validarContato", () => {
  it("normaliza nome, telefone (DDD padrão) e e-mail", () => {
    expect(validarContato(base, "61")).toEqual({
      ok: true,
      contato: { full_name: "Ana Fictícia", phone_e164: "+5561999998888", email_key: "ana@exemplo.test", payer: "Particular" },
    });
  });

  it("telefone e e-mail podem ficar em branco", () => {
    const r = validarContato({ ...base, telefone: " ", email: "" }, "61");
    expect(r).toEqual({ ok: true, contato: { full_name: "Ana Fictícia", phone_e164: null, email_key: null, payer: "Particular" } });
  });

  it("recusa nome vazio, telefone ilegível e e-mail incompleto", () => {
    expect(validarContato({ ...base, nome: " " }, "61").ok).toBe(false);
    expect(validarContato({ ...base, telefone: "123" }, "61").ok).toBe(false);
    expect(validarContato({ ...base, email: "ana@" }, "61").ok).toBe(false);
  });
});

describe("textoDoContato", () => {
  it("monta o texto da linha do tempo", () => {
    expect(textoDoContato("Ligação", " retornar amanhã ")).toEqual({ ok: true, texto: "Ligação: retornar amanhã" });
    expect(textoDoContato("Recado", "")).toEqual({ ok: true, texto: "Recado" });
  });
  it("recusa tipo desconhecido e resumo longo", () => {
    expect(textoDoContato("Outro", "").ok).toBe(false);
    expect(textoDoContato("Mensagem", "x".repeat(201)).ok).toBe(false);
  });
});

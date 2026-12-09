import { describe, expect, it } from "vitest";
import { montarEmailConvite } from "./email-convite";

const base = { nome: "Ana Fictícia", clinica: "Clínica Aurora (fictícia)", perfil: "Recepção", link: "http://localhost:3000/auth/confirmar?token_hash=abc" };

describe("e-mail de convite", () => {
  it("leva o link e o perfil, no texto e no HTML", () => {
    const e = montarEmailConvite(base);
    expect(e.assunto).toContain("Clínica Aurora");
    expect(e.texto).toContain(base.link);
    expect(e.html).toContain("token_hash=abc");
    expect(e.html).toContain("Recepção");
  });

  it("não deixa o nome virar código no HTML", () => {
    const e = montarEmailConvite({ ...base, nome: '<script>alert("x")</script>' });
    expect(e.html).not.toContain("<script>");
  });
});

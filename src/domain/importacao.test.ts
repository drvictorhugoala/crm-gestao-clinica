import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { gerarDadosFicticios } from "@/data/ficticio";
import { chaveDaLinha, lerCsv, planejarImportacao, resumoDoPlano } from "./importacao";

// Planilha e cadastro fictícios.
const csv = readFileSync(join(process.cwd(), "supabase/seed/importacao-ficticia.csv"), "utf8");
const dados = gerarDadosFicticios(new Date("2026-12-14T15:00:00Z"));
const existentes = dados.pacientes.map((p) => ({ id: p.id, phone_e164: p.phone_e164, email_key: p.email_key, created_at: p.created_at }));
const medicos = [
  { id: "med-helena", nome: "Dra. Helena Lima" },
  { id: "med-bruno", nome: "Dr. Bruno Teixeira" },
];
const mapa = { nome: "Nome", telefone: "Celular", email: "E-mail", forma: "Convênio", medico: "Médico" };

describe("lerCsv", () => {
  it("lê colunas e linhas, com ; e aspas", () => {
    const { colunas, linhas } = lerCsv(csv);
    expect(colunas).toEqual(["Nome", "Celular", "E-mail", "Convênio", "Médico", "CPF", "Observação clínica"]);
    expect(linhas).toHaveLength(10);
    expect(linhas[9].Nome).toBe("Paciente; com ponto e vírgula");
  });
  it("aceita vírgula como separador", () => {
    expect(lerCsv('a,b\n1,"x, y"\n').linhas).toEqual([{ a: "1", b: "x, y" }]);
  });
});

describe("planejarImportacao (simulação)", () => {
  const { linhas } = lerCsv(csv);
  const plano = planejarImportacao(linhas, mapa, existentes, medicos, "61");

  it("conta fichas novas, existentes e problemas", () => {
    // Novas: Um, Dois (com a repetida), Sem Telefone, Telefone Ruim, Médico Desconhecido, ponto e vírgula.
    expect(plano.novas).toHaveLength(6);
    // Beatriz (pelo telefone) e paciente02 (pelo e-mail) já existiam.
    expect(plano.atualizadas.map((a) => a.id).sort()).toEqual(["p01", "p02"]);
    expect(plano.repetidasNaPlanilha).toBe(1);
    expect(plano.invalidas).toBe(1);
    expect(plano.telefonesIlegiveis).toBe(1);
    expect(plano.medicosNaoEncontrados).toBe(1);
  });

  it("nome nunca une: nomes diferentes com mesmo contato viram a ficha existente", () => {
    expect(plano.novas.some((n) => n.email_key === "paciente02@exemplo.test")).toBe(false);
  });

  it("repetida na planilha completa a ficha nova (sem 9 e com 9 são o mesmo número)", () => {
    const dois = plano.novas.find((n) => n.full_name === "Paciente Importado Dois")!;
    expect(dois.phone_e164).toBe("+5561999110002");
    expect(dois.email_key).toBe("importado2@exemplo.test");
    expect(dois.doctor_id).toBe("med-bruno");
  });

  it("só nome, telefone, e-mail, forma e médico entram: nada de CPF ou observação", () => {
    for (const n of plano.novas) {
      expect(Object.keys(n).sort()).toEqual(["chave", "doctor_id", "email_key", "full_name", "payer", "phone_e164"]);
    }
  });

  it("rodar de novo com o resultado já importado não cria nada novo", () => {
    const depois = [
      ...existentes,
      ...plano.novas.map((n, i) => ({ id: `imp-${i}`, phone_e164: n.phone_e164, email_key: n.email_key, created_at: "2026-12-14T15:00:00.000Z" })),
    ];
    const segunda = planejarImportacao(linhas, mapa, depois, medicos, "61");
    // Só a ficha sem telefone e sem e-mail ficaria de fora da regra; aqui todas têm contato.
    expect(segunda.novas).toHaveLength(0);
  });

  it("resumo só com números", () => {
    const texto = resumoDoPlano(plano, linhas.length).join("\n");
    expect(texto).toContain("Fichas novas: 6");
    expect(texto).not.toMatch(/@|Paciente|\+55/);
  });

  it("chave da linha não depende de acento nem de maiúscula", () => {
    expect(chaveDaLinha({ full_name: "José", phone_e164: null, email_key: null })).toBe(chaveDaLinha({ full_name: "jose", phone_e164: null, email_key: null }));
  });
});

import { describe, expect, it } from "vitest";
import { gerarDadosFicticios } from "./ficticio";

const dados = gerarDadosFicticios(new Date("2031-03-11T15:00:00Z"));

describe("dados fictícios", () => {
  it("toda referência aponta para algo que existe", () => {
    const pacientes = new Set(dados.pacientes.map((p) => p.id));
    const medicos = new Set(dados.medicos.map((m) => m.id));
    const pessoas = new Set(dados.equipe.map((m) => m.id));
    const etapas = new Set(dados.etapas.map((e) => e.id));
    expect(dados.consultas.every((c) => pacientes.has(c.patient_id) && medicos.has(c.doctor_id))).toBe(true);
    expect(dados.cards.every((c) => pacientes.has(c.patient_id) && etapas.has(c.stage_id))).toBe(true);
    expect(dados.tarefas.every((t) => pessoas.has(t.owner_id) && (t.patient_id === null || pacientes.has(t.patient_id)))).toBe(true);
  });

  it("só usa telefones e e-mails de teste", () => {
    expect(dados.pacientes.every((p) => /^\+551190000\d{4}$/.test(p.phone_e164 ?? ""))).toBe(true);
    expect([...dados.pacientes.map((p) => p.email_key), ...dados.equipe.map((m) => m.email)].every((e) => e?.endsWith(".test"))).toBe(true);
  });

  it("não tem campo de CPF, endereço ou dado clínico", () => {
    const campos = new Set(dados.pacientes.flatMap((p) => Object.keys(p)));
    for (const proibido of ["cpf", "endereco", "address", "diagnostico", "queixa", "exame"]) {
      expect(campos.has(proibido)).toBe(false);
    }
  });

  it("Perdido sempre tem motivo", () => {
    const perdido = dados.etapas.find((e) => e.is_lost)!;
    expect(dados.cards.filter((c) => c.stage_id === perdido.id).every((c) => c.lost_reason)).toBe(true);
  });
});

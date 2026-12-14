import { describe, expect, it } from "vitest";
import { gerarDadosFicticios } from "@/data/ficticio";
import { podeAcessar, podeVerPaciente, recortarPorPerfil } from "./recorte";
import type { MembroEquipe } from "./tipos";

const agora = new Date("2031-03-11T15:00:00Z");
const dados = gerarDadosFicticios(agora);
const pessoa = (id: string) => dados.equipe.find((m) => m.id === id) as MembroEquipe;

describe("recortarPorPerfil", () => {
  it("gestor vê tudo, inclusive a equipe", () => {
    const r = recortarPorPerfil(dados, pessoa("eq-paulo"));
    expect(r.pacientes).toHaveLength(dados.pacientes.length);
    expect(r.consultas).toHaveLength(dados.consultas.length);
    expect(r.equipe).toHaveLength(dados.equipe.length);
  });

  it("recepção vê todos os pacientes e a agenda, mas não a equipe", () => {
    const r = recortarPorPerfil(dados, pessoa("eq-marina"));
    expect(r.pacientes).toHaveLength(dados.pacientes.length);
    expect(r.consultas).toHaveLength(dados.consultas.length);
    expect(r.equipe).toEqual([]);
    // Só nome das pessoas, sem e-mail nem perfil.
    expect(Object.keys(r.pessoas[0]).sort()).toEqual(["full_name", "id"]);
  });

  it("médico vê só os próprios pacientes, cards, consultas e eventos", () => {
    const r = recortarPorPerfil(dados, pessoa("eq-helena"));
    expect(r.pacientes.length).toBeGreaterThan(0);
    expect(r.pacientes.every((p) => p.doctor_id === "med-helena")).toBe(true);
    expect(r.consultas.every((c) => c.doctor_id === "med-helena")).toBe(true);
    const ids = new Set(r.pacientes.map((p) => p.id));
    expect(r.cards.every((c) => ids.has(c.patient_id))).toBe(true);
    expect(r.eventos.every((e) => ids.has(e.patient_id))).toBe(true);
    expect(r.equipe).toEqual([]);
  });

  it("médico não recebe tarefa de paciente de outro médico", () => {
    const r = recortarPorPerfil(dados, pessoa("eq-bruno"));
    const ids = new Set(r.pacientes.map((p) => p.id));
    expect(r.tarefas.every((t) => t.owner_id === "eq-bruno" || (t.patient_id && ids.has(t.patient_id)))).toBe(true);
    expect(r.tarefas.some((t) => t.patient_id === "p01")).toBe(false);
  });

  it("acesso não ativo, ausente ou de outra organização não recebe nada", () => {
    for (const membro of [
      pessoa("eq-joana"), // convidada, ainda não ativa
      { ...pessoa("eq-paulo"), status: "suspenso" as const },
      { ...pessoa("eq-paulo"), organization_id: "outra" },
      { ...pessoa("eq-paulo"), role: "admin" as unknown as "gestor" },
      null,
    ]) {
      const r = recortarPorPerfil(dados, membro);
      expect(r.pacientes).toEqual([]);
      expect(r.consultas).toEqual([]);
      expect(r.tarefas).toEqual([]);
      expect(r.equipe).toEqual([]);
    }
  });

  it("ficha com exclusão lógica não aparece", () => {
    const comExcluida = {
      ...dados,
      pacientes: dados.pacientes.map((p) => (p.id === "p01" ? { ...p, deleted_at: agora.toISOString() } : p)),
    };
    const r = recortarPorPerfil(comExcluida, pessoa("eq-paulo"));
    expect(r.pacientes.some((p) => p.id === "p01")).toBe(false);
    expect(r.cards.some((c) => c.patient_id === "p01")).toBe(false);
  });

  it("ficha absorvida numa junção não aparece para nenhum perfil", () => {
    const comAbsorvida = {
      ...dados,
      pacientes: dados.pacientes.map((p) =>
        p.id === "p01" ? { ...p, absorbed_at: agora.toISOString(), merged_into_id: "p02" } : p,
      ),
    };
    for (const id of ["eq-paulo", "eq-marina", "eq-helena"]) {
      const r = recortarPorPerfil(comAbsorvida, pessoa(id));
      expect(r.pacientes.some((p) => p.id === "p01")).toBe(false);
    }
  });
});

describe("podeVerPaciente", () => {
  const ficha = { organization_id: "org-aurora", doctor_id: "med-helena", deleted_at: null, absorbed_at: null };
  it("gestor e recepção veem; médico só a sua", () => {
    expect(podeVerPaciente(pessoa("eq-paulo"), ficha)).toBe(true);
    expect(podeVerPaciente(pessoa("eq-marina"), ficha)).toBe(true);
    expect(podeVerPaciente(pessoa("eq-helena"), ficha)).toBe(true);
    expect(podeVerPaciente(pessoa("eq-bruno"), ficha)).toBe(false);
  });
  it("acesso não ativo, outra clínica, ficha excluída ou absorvida: nega", () => {
    expect(podeVerPaciente(pessoa("eq-joana"), ficha)).toBe(false);
    expect(podeVerPaciente(pessoa("eq-paulo"), { ...ficha, organization_id: "outra" })).toBe(false);
    expect(podeVerPaciente(pessoa("eq-paulo"), { ...ficha, deleted_at: "2026-12-01T00:00:00Z" })).toBe(false);
    expect(podeVerPaciente(pessoa("eq-paulo"), { ...ficha, absorbed_at: "2026-12-01T00:00:00Z" })).toBe(false);
  });
});

describe("podeAcessar", () => {
  it("duplicadas: gestor e recepção, médico não", () => {
    expect(podeAcessar("gestor", "duplicadas")).toBe(true);
    expect(podeAcessar("recepcao", "duplicadas")).toBe(true);
    expect(podeAcessar("medico", "duplicadas")).toBe(false);
  });

  it("equipe, auditoria e financeiro são só do gestor", () => {
    for (const area of ["equipe", "auditoria", "financeiro", "contratos"] as const) {
      expect(podeAcessar("gestor", area)).toBe(true);
      expect(podeAcessar("medico", area)).toBe(false);
      expect(podeAcessar("recepcao", area)).toBe(false);
    }
  });

  it("sem perfil, nega", () => {
    expect(podeAcessar(null, "agenda")).toBe(false);
    expect(podeAcessar(undefined, "pacientes")).toBe(false);
  });
});

describe("valores para a recepção", () => {
  it("todo campo em centavos sai zerado, em qualquer nível", async () => {
    const { zerarValores } = await import("./recorte");
    const entrada = { nome: "Consulta fictícia", price_cents: 35000, itens: [{ amount_cents: 1200, qtd: 2 }] };
    expect(zerarValores(entrada)).toEqual({ nome: "Consulta fictícia", price_cents: 0, itens: [{ amount_cents: 0, qtd: 2 }] });
    expect(entrada.price_cents).toBe(35000);
  });
});

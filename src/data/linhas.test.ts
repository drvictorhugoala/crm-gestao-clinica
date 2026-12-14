import { describe, expect, it } from "vitest";
import { paraEtapa, paraMedico, paraMembro, paraOrganizacao, paraPaciente } from "./linhas";

describe("conversão das linhas do banco", () => {
  it("médico: o nome do banco vira o nome da tela", () => {
    expect(paraMedico({ id: "m1", name: "Dra. Fictícia" })).toEqual({ id: "m1", nome: "Dra. Fictícia" });
  });

  it("paciente: datas viram ISO e campos vazios não quebram a tela", () => {
    const p = paraPaciente({
      id: "p1", organization_id: "o1", full_name: "Paciente Fictício",
      phone_e164: "+5511900000099", email_key: null, payer: null, origin: null,
      tags: null, doctor_id: null, owner_id: null,
      consent_whatsapp_at: "2026-12-01T10:00:00+00:00", opt_out_at: null,
      created_at: "2026-12-01T10:00:00+00:00", deleted_at: null,
    });
    expect(p.created_at).toBe("2026-12-01T10:00:00.000Z");
    expect(p.consent_whatsapp_at).toBe("2026-12-01T10:00:00.000Z");
    expect(p.payer).toBe("");
    expect(p.tags).toEqual([]);
    expect(p.deleted_at).toBeNull();
  });

  it("organização: modo desconhecido vira desligada (na dúvida, não une nada)", () => {
    expect(paraOrganizacao({ id: "o1", name: "C", timezone: "America/Sao_Paulo", identity_mode: "aplicar", default_area_code: "61" }).identity_mode).toBe("aplicar");
    expect(paraOrganizacao({ id: "o1", name: "C", timezone: "America/Sao_Paulo", identity_mode: "outro", default_area_code: "61" }).identity_mode).toBe("desligada");
  });

  it("etapa: prazo vazio continua vazio", () => {
    expect(paraEtapa({ id: "e1", name: "Etapa", position: 3, sla_hours: null, is_won: false, is_lost: false }).sla_hours).toBeNull();
  });

  it("membro: o perfil vem do cadastro da equipe, como está no banco", () => {
    expect(paraMembro({ id: "s1", organization_id: "o1", full_name: "X", email: "x@exemplo.test", role: "recepcao", status: "ativo", doctor_id: null }).role).toBe("recepcao");
  });
});

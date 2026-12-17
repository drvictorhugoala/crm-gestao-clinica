import { describe, expect, it } from "vitest";
import { formatarPercentual, novosContatosNaSemana, pacientesSemRetornoMarcado, taxaDeComparecimento } from "./indicadores";
import type { CardFunil, Consulta, Paciente } from "./tipos";

const agora = new Date("2031-03-11T12:00:00Z");
const diasAtras = (d: number) => new Date(agora.getTime() - d * 86400_000).toISOString();

const paciente = (criado: string): Paciente => ({
  id: criado, organization_id: "o", full_name: "Fictício", phone_e164: null, email_key: null, payer: "Particular",
  origin: "Teste", tags: [], doctor_id: null, owner_id: null, consent_whatsapp_at: null, opt_out_at: null,
  created_at: criado, deleted_at: null, absorbed_at: null, merged_into_id: null,
});
const consulta = (dias: number, status: Consulta["status"]): Consulta => ({
  id: `${dias}${status}`, patient_id: "p", doctor_id: "m", room_id: null, starts_at: diasAtras(dias), ends_at: diasAtras(dias), kind: "Teste", status,
});

describe("indicadores", () => {
  it("novos contatos: só fichas dos últimos 7 dias", () => {
    const lista = [paciente(diasAtras(1)), paciente(diasAtras(6.9)), paciente(diasAtras(8))];
    expect(novosContatosNaSemana(lista, agora)).toBe(2);
  });

  it("comparecimento = realizadas ÷ (realizadas + faltas)", () => {
    const lista = [consulta(1, "realizada"), consulta(2, "realizada"), consulta(3, "realizada"), consulta(4, "faltou"), consulta(5, "cancelada"), consulta(40, "faltou")];
    expect(taxaDeComparecimento(lista, agora)).toBe(0.75);
  });

  it("comparecimento sem dados devolve null", () => {
    expect(taxaDeComparecimento([consulta(1, "cancelada")], agora)).toBeNull();
    expect(formatarPercentual(null)).toBe("sem dados");
  });

  it("sem retorno marcado conta pacientes na etapa Compareceu", () => {
    const c = (p: string, etapa: string) => ({ id: p + etapa, patient_id: p, stage_id: etapa } as CardFunil);
    expect(pacientesSemRetornoMarcado([c("a", "comp"), c("b", "comp"), c("c", "outra")], "comp")).toBe(2);
  });
});

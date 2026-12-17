import { describe, expect, it } from "vitest";
import { estaAtrasado } from "./funil";
import type { CardFunil, EtapaFunil } from "./tipos";

const agora = new Date("2031-03-11T12:00:00Z");
const etapa = (sla: number | null, extra: Partial<EtapaFunil> = {}): EtapaFunil => ({
  id: "e", name: "Etapa", position: 1, sla_hours: sla, is_won: false, is_lost: false, ...extra,
});
const card = (horasAtras: number): CardFunil => ({
  id: "c", patient_id: "p", stage_id: "e", doctor_id: null, owner_id: null, source: "Teste",
  next_action: null, next_action_at: null, lost_reason: null,
  stage_updated_at: new Date(agora.getTime() - horasAtras * 3600_000).toISOString(),
});

describe("estaAtrasado", () => {
  it("atrasa quando passa do prazo", () => {
    expect(estaAtrasado(card(25), etapa(24), agora)).toBe(true);
    expect(estaAtrasado(card(23), etapa(24), agora)).toBe(false);
  });
  it("etapa sem prazo nunca atrasa", () => {
    expect(estaAtrasado(card(1000), etapa(null), agora)).toBe(false);
  });
  it("etapas finais nunca atrasam", () => {
    expect(estaAtrasado(card(1000), etapa(1, { is_won: true }), agora)).toBe(false);
    expect(estaAtrasado(card(1000), etapa(1, { is_lost: true }), agora)).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { diaNoFuso, inicioDoDia, segundaDaSemana, somarDias } from "./datas";

describe("datas no fuso da clínica", () => {
  it("23h de São Paulo ainda é o mesmo dia, mesmo já sendo o dia seguinte em UTC", () => {
    expect(diaNoFuso("2031-03-12T02:00:00Z", "America/Sao_Paulo")).toBe("2031-03-11");
  });
  it("meia-noite em São Paulo é 03h em UTC", () => {
    expect(inicioDoDia("2031-03-11", "America/Sao_Paulo")).toBe("2031-03-11T03:00:00.000Z");
  });
  it("soma dias atravessando o mês", () => {
    expect(somarDias("2031-02-28", 1)).toBe("2031-03-01");
  });
  it("acha a segunda-feira da semana", () => {
    expect(segundaDaSemana("2031-03-13")).toBe("2031-03-10"); // quinta → segunda
    expect(segundaDaSemana("2031-03-16")).toBe("2031-03-10"); // domingo → segunda anterior
  });
});

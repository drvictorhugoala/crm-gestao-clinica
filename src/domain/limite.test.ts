import { describe, expect, it } from "vitest";
import { estaBloqueado, registrarFalha, type RegistroTentativas } from "./limite";

const t0 = new Date("2026-12-09T12:00:00Z");
const mais = (min: number) => new Date(t0.getTime() + min * 60_000);

function errar(vezes: number, inicio = t0) {
  let reg: RegistroTentativas | null = null;
  const bloqueios: boolean[] = [];
  for (let i = 0; i < vezes; i++) {
    const r = registrarFalha(reg, inicio);
    reg = r.registro;
    bloqueios.push(r.acabouDeBloquear);
  }
  return { reg, bloqueios };
}

describe("limite de tentativas de login", () => {
  it("4 erros ainda deixam tentar", () => {
    expect(estaBloqueado(errar(4).reg, t0)).toBe(false);
  });

  it("5 erros em 15 minutos bloqueiam, e o bloqueio é avisado uma vez só", () => {
    const { reg, bloqueios } = errar(6);
    expect(estaBloqueado(reg, mais(1))).toBe(true);
    expect(bloqueios.filter(Boolean)).toHaveLength(1);
    expect(bloqueios[4]).toBe(true);
  });

  it("depois de 15 minutos o contador recomeça", () => {
    const { reg } = errar(5);
    expect(estaBloqueado(reg, mais(15))).toBe(false);
    expect(registrarFalha(reg, mais(16)).registro.attempts).toBe(1);
  });

  it("sem registro, não há bloqueio", () => {
    expect(estaBloqueado(null, t0)).toBe(false);
  });
});

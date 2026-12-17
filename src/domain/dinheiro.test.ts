import { describe, expect, it } from "vitest";
import { formatarCentavos } from "./dinheiro";

// Remove os espaços especiais que o formatador usa entre "R$" e o número.
const normalizar = (texto: string) => texto.replace(/\s/g, " ");

describe("formatarCentavos", () => {
  it("mostra centavos como reais", () => {
    expect(normalizar(formatarCentavos(12345))).toBe("R$ 123,45");
  });

  it("mostra zero", () => {
    expect(normalizar(formatarCentavos(0))).toBe("R$ 0,00");
  });

  it("recusa valor com fração de centavo", () => {
    expect(() => formatarCentavos(10.5)).toThrow();
  });
});

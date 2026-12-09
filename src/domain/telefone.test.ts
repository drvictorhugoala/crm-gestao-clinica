import { describe, expect, it } from "vitest";
import { formatarTelefone } from "./telefone";

describe("formatarTelefone (só exibição)", () => {
  it("formata celular brasileiro", () => {
    expect(formatarTelefone("+5511900000001")).toBe("+55 11 90000-0001");
  });
  it("sem telefone", () => {
    expect(formatarTelefone(null)).toBe("sem registro");
  });
});

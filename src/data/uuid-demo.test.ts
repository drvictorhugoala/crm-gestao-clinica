import { describe, expect, it } from "vitest";
import { uuidDemo } from "./uuid-demo";

describe("uuidDemo", () => {
  it("gera sempre o mesmo identificador para a mesma chave", () => {
    expect(uuidDemo("p01")).toBe(uuidDemo("p01"));
  });

  it("gera identificadores diferentes para chaves diferentes", () => {
    expect(uuidDemo("p01")).not.toBe(uuidDemo("p02"));
  });

  it("tem o formato que o banco aceita como uuid", () => {
    expect(uuidDemo("eq-paulo")).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });
});

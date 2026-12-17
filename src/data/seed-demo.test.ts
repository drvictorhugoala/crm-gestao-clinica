import { describe, expect, it } from "vitest";
import { gerarDadosFicticios } from "./ficticio";
import { gerarSqlDemo } from "./seed-demo";
import { uuidDemo } from "./uuid-demo";

const ancora = new Date("2026-12-09T15:00:00Z"); // 12h em São Paulo
const sql = gerarSqlDemo(gerarDadosFicticios(ancora), ancora);

describe("carga de demonstração", () => {
  it("nunca apaga nem recria nada", () => {
    expect(sql).not.toMatch(/\b(delete|drop|truncate|alter)\b/i);
  });

  it("toda gravação é inserir ou atualizar pelo identificador", () => {
    const inserts = sql.match(/insert into/g)?.length ?? 0;
    const conflitos = sql.match(/on conflict \(id\) do update/g)?.length ?? 0;
    expect(inserts).toBe(7);
    expect(conflitos).toBe(inserts);
  });

  it("usa identificadores fixos, sempre os mesmos", () => {
    expect(sql).toContain(uuidDemo("p01"));
    expect(gerarSqlDemo(gerarDadosFicticios(ancora), ancora)).toBe(sql);
  });

  it("deixa as datas relativas ao dia em que roda", () => {
    // Consulta da p05: hoje às 9h = 9 * 3600 segundos depois da meia-noite.
    expect(sql).toContain("interval '32400 seconds'");
    expect(sql).not.toMatch(/'2026-\d\d-\d\dT/);
  });

  it("só tem contatos fictícios", () => {
    const telefones = sql.match(/'\+\d+'/g) ?? [];
    expect(telefones.length).toBe(14);
    for (const t of telefones) expect(t).toMatch(/^'\+55119000000\d\d'$/);
    const emails = sql.match(/'[^' ]+@[^' ]+'/g) ?? [];
    for (const e of emails) expect(e).toMatch(/\.test'$/);
  });
});

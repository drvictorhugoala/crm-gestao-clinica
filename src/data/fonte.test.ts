import { describe, expect, it } from "vitest";
import { escolherFonte } from "./fonte";

const completo = {
  NEXT_PUBLIC_SUPABASE_URL: "https://exemplo.supabase.co",
  SUPABASE_SECRET_KEY: "chave-ficticia",
  CRM_ORGANIZACAO_SLUG: "clinica-aurora-ficticia",
};

describe("escolherFonte", () => {
  it("usa o banco quando as três variáveis estão preenchidas", () => {
    expect(escolherFonte(completo).tipo).toBe("banco");
  });

  it("volta para os dados fictícios se faltar qualquer variável", () => {
    for (const nome of Object.keys(completo)) {
      expect(escolherFonte({ ...completo, [nome]: undefined }).tipo).toBe("ficticio");
      expect(escolherFonte({ ...completo, [nome]: "  " }).tipo).toBe("ficticio");
    }
  });

  it("sem nada configurado, usa os dados fictícios", () => {
    expect(escolherFonte({}).tipo).toBe("ficticio");
  });
});

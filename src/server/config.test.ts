import { describe, expect, it } from "vitest";
import { lerConfiguracao } from "./config";

const completo = {
  NEXT_PUBLIC_SUPABASE_URL: "https://exemplo.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "publicavel-ficticia",
  SUPABASE_SECRET_KEY: "secreta-ficticia",
  CRM_ORGANIZACAO_SLUG: "clinica-aurora-ficticia",
};

describe("configuração", () => {
  it("com as quatro variáveis, o sistema funciona", () => {
    expect(lerConfiguracao(completo)?.organizacao).toBe("clinica-aurora-ficticia");
  });

  it("faltando qualquer uma, o sistema nega o acesso", () => {
    for (const nome of Object.keys(completo)) {
      expect(lerConfiguracao({ ...completo, [nome]: undefined })).toBeNull();
      expect(lerConfiguracao({ ...completo, [nome]: "   " })).toBeNull();
    }
    expect(lerConfiguracao({})).toBeNull();
  });

  it("endereço do sistema sem barra no fim e código do primeiro gestor opcional", () => {
    const c = lerConfiguracao({ ...completo, APP_URL: "http://localhost:3000/" });
    expect(c?.appUrl).toBe("http://localhost:3000");
    expect(c?.codigoPrimeiroGestor).toBeNull();
  });

  it("e-mail só liga com chave e remetente juntos", () => {
    expect(lerConfiguracao(completo)?.email).toBeNull();
    expect(lerConfiguracao({ ...completo, EMAIL_API_KEY: "chave-ficticia" })?.email).toBeNull();
    expect(lerConfiguracao({ ...completo, EMAIL_API_KEY: "chave-ficticia", EMAIL_FROM: "CRM <convites@exemplo.test>" })?.email?.remetente).toBe("CRM <convites@exemplo.test>");
  });
});

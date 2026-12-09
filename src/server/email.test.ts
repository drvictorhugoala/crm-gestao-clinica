import { describe, expect, it } from "vitest";
import { enviarEmail } from "./email";

const config = { chave: "chave-ficticia", remetente: "CRM <convites@exemplo.test>" };
const msg = { para: "ana@exemplo.test", assunto: "A", texto: "T", html: "<p>H</p>", chaveUnica: "convite:1" };

describe("envio de e-mail", () => {
  it("chama a Resend com a chave, a chave única e o destinatário", async () => {
    let pedido: { url: string; init: RequestInit } | null = null;
    const ok = await enviarEmail(config, msg, (async (url: string, init: RequestInit) => {
      pedido = { url, init };
      return new Response(JSON.stringify({ id: "x" }), { status: 200 });
    }) as unknown as typeof fetch);
    expect(ok).toBe(true);
    expect(pedido!.url).toBe("https://api.resend.com/emails");
    const h = new Headers(pedido!.init.headers);
    expect(h.get("Authorization")).toBe("Bearer chave-ficticia");
    expect(h.get("Idempotency-Key")).toBe("convite:1");
    expect(JSON.parse(String(pedido!.init.body)).to).toEqual(["ana@exemplo.test"]);
  });

  it("recusa ou falta de conexão devolvem falso, sem quebrar", async () => {
    expect(await enviarEmail(config, msg, (async () => new Response("{}", { status: 422 })) as unknown as typeof fetch)).toBe(false);
    expect(await enviarEmail(config, msg, (async () => { throw new Error("rede"); }) as unknown as typeof fetch)).toBe(false);
  });
});

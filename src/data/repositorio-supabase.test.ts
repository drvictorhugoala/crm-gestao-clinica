import { describe, expect, it } from "vitest";
import { criarRepositorioSupabase } from "./repositorio-supabase";

/**
 * Banco de mentira: responde às leituras como o Supabase responderia,
 * com dados fictícios. Guarda os endereços pedidos para conferirmos os filtros.
 */
function bancoFalso(tabelas: Record<string, Record<string, unknown>[]>) {
  const pedidos: URL[] = [];
  const gavetas: (string | null)[] = [];
  const fetchFalso = async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof entrada === "string" ? entrada : entrada instanceof URL ? entrada.href : entrada.url);
    pedidos.push(url);
    gavetas.push(new Headers(init?.headers).get("Accept-Profile"));
    const tabela = url.pathname.split("/").pop()!;
    let linhas = tabelas[tabela] ?? [];
    const slug = url.searchParams.get("slug");
    if (slug) linhas = linhas.filter((l) => `eq.${l.slug}` === slug);
    const inicio = Number(url.searchParams.get("offset") ?? 0);
    const limite = Number(url.searchParams.get("limit") ?? 1000);
    linhas = linhas.slice(inicio, inicio + Math.min(limite, 1000));
    const unico = new Headers(init?.headers).get("Accept") === "application/vnd.pgrst.object+json";
    return new Response(JSON.stringify(unico ? (linhas[0] ?? null) : linhas), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { pedidos, gavetas, fetchFalso };
}

const ORG = { id: "org-1", slug: "clinica-teste", name: "Clínica Teste (fictícia)", timezone: "America/Sao_Paulo" };

function dadosBase(qtdPacientes: number) {
  return {
    organizations: [ORG],
    doctors: [{ id: "d1", name: "Dra. Fictícia" }],
    staff_members: [{ id: "s1", organization_id: "org-1", full_name: "Gestor Fictício", email: "g@exemplo.test", role: "gestor", status: "ativo", doctor_id: null }],
    rooms: [{ id: "r1", name: "Sala 1" }],
    patients: Array.from({ length: qtdPacientes }, (_, i) => ({
      id: `p${String(i).padStart(5, "0")}`, organization_id: "org-1", full_name: `Paciente ${i}`,
      phone_e164: null, email_key: null, payer: "Particular", origin: "Site", tags: [],
      doctor_id: "d1", owner_id: "s1", consent_whatsapp_at: null, opt_out_at: null,
      created_at: "2026-12-01T12:00:00+00:00", deleted_at: null,
    })),
    timeline_events: [],
    funnel_stages: [
      { id: "e2", name: "Segunda", position: 2, sla_hours: null, is_won: false, is_lost: false },
      { id: "e1", name: "Primeira", position: 1, sla_hours: 24, is_won: false, is_lost: false },
    ],
    funnel_cards: [],
    appointments: [],
    tasks: [],
  };
}

async function carregar(tabelas: Record<string, Record<string, unknown>[]>) {
  const { pedidos, gavetas, fetchFalso } = bancoFalso(tabelas);
  const repo = criarRepositorioSupabase({
    url: "https://exemplo.supabase.co",
    chaveSecreta: "chave-ficticia",
    organizacao: "clinica-teste",
    fetch: fetchFalso as typeof fetch,
  });
  return { dados: await repo.carregarDados(new Date()), pedidos, gavetas };
}

describe("repositório do banco", () => {
  it("lê tudo da organização configurada e converte para as telas", async () => {
    const { dados, pedidos } = await carregar(dadosBase(3));
    expect(dados.organizacao.name).toBe("Clínica Teste (fictícia)");
    expect(dados.medicos).toEqual([{ id: "d1", nome: "Dra. Fictícia" }]);
    expect(dados.pacientes).toHaveLength(3);
    expect(dados.etapas.map((e) => e.name)).toEqual(["Primeira", "Segunda"]);
    // Toda leitura de tabela filtra pela organização.
    const leituras = pedidos.filter((u) => !u.pathname.endsWith("/organizations"));
    for (const u of leituras) expect(u.searchParams.get("organization_id")).toBe("eq.org-1");
  });

  it("não traz registros excluídos de pacientes, cards, consultas e tarefas", async () => {
    const { pedidos } = await carregar(dadosBase(1));
    for (const tabela of ["patients", "funnel_cards", "appointments", "tasks", "doctors", "rooms"]) {
      const u = pedidos.find((p) => p.pathname.endsWith(`/${tabela}`))!;
      expect(u.searchParams.get("deleted_at")).toBe("is.null");
    }
  });

  it("lê em páginas: mais de 1000 pacientes chegam todos", async () => {
    const { dados } = await carregar(dadosBase(1001));
    expect(dados.pacientes).toHaveLength(1001);
  });

  it("organização errada dá erro claro, sem dado de paciente", async () => {
    const base = dadosBase(1);
    await expect(carregar({ ...base, organizations: [] })).rejects.toThrow("CRM_ORGANIZACAO_SLUG");
  });

  it("usa a gaveta crm do banco", async () => {
    const { gavetas } = await carregar(dadosBase(1));
    expect(gavetas.length).toBeGreaterThan(0);
    for (const g of gavetas) expect(g).toBe("crm");
  });
});

import "server-only";
import type { ClienteServico } from "./supabase";

/** A página só funciona enquanto não existe nenhum gestor na clínica. */
export async function existeGestor(banco: ClienteServico, orgId: string): Promise<boolean> {
  const { count, error } = await banco
    .from("staff_members")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId)
    .eq("role", "gestor")
    .not("auth_user_id", "is", null);
  if (error) throw new Error("Falha ao ler a equipe.");
  return (count ?? 0) > 0;
}


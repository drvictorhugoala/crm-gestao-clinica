"use server";

import { cookies } from "next/headers";
import { repositorio } from "@/data";
import { COOKIE_PESSOA_DEV, seletorDePerfilLigado } from "@/server/contexto";

/** Troca a pessoa do seletor de perfil. Recusa fora do desenvolvimento. */
export async function trocarPessoaDev(formData: FormData) {
  if (!seletorDePerfilLigado()) {
    throw new Error("Seletor de perfil disponível só em desenvolvimento.");
  }
  const id = String(formData.get("pessoa") ?? "");
  const { equipe } = await repositorio.carregarDados(new Date());
  if (!equipe.some((m) => m.id === id)) return;
  (await cookies()).set(COOKIE_PESSOA_DEV, id, { httpOnly: true, sameSite: "lax", path: "/" });
}

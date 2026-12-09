"use client";

import { trocarPessoaDev } from "../acoes-dev";
import { ROTULO_PERFIL, ROTULO_SITUACAO_ACESSO } from "./rotulos";
import type { Perfil, SituacaoAcesso } from "@/domain/tipos";

interface Pessoa {
  id: string;
  full_name: string;
  role: Perfil;
  status: SituacaoAcesso;
}

/** Seletor de perfil: só aparece em desenvolvimento. Some na Etapa 4. */
export function SeletorPerfil({ pessoas, atual }: { pessoas: Pessoa[]; atual: string | null }) {
  return (
    <form action={trocarPessoaDev} className="flex items-center gap-2 rounded-full border border-dashed border-violet-300 bg-violet-50 px-3 py-1.5 text-sm">
      <label htmlFor="pessoa" className="font-medium text-violet-900">
        Ver como (só em teste):
      </label>
      <select
        id="pessoa"
        name="pessoa"
        defaultValue={atual ?? undefined}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="rounded-md border border-violet-200 bg-white px-2 py-1 text-violet-900"
      >
        {pessoas.map((p) => (
          <option key={p.id} value={p.id}>
            {p.full_name}, {ROTULO_PERFIL[p.role]}
            {p.status !== "ativo" ? ` (${ROTULO_SITUACAO_ACESSO[p.status].toLowerCase()})` : ""}
          </option>
        ))}
      </select>
      <noscript>
        <button type="submit">Trocar</button>
      </noscript>
    </form>
  );
}

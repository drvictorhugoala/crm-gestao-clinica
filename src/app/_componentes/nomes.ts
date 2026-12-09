import type { Contexto } from "@/server/contexto";

/** Mapas de id para nome, a partir dos dados já recortados. */
export function mapasDeNomes(ctx: Contexto) {
  const { dados } = ctx;
  return {
    paciente: new Map(dados.pacientes.map((p) => [p.id, p.full_name])),
    medico: new Map(dados.medicos.map((m) => [m.id, m.nome])),
    sala: new Map(dados.salas.map((s) => [s.id, s.name])),
    pessoa: new Map(dados.pessoas.map((p) => [p.id, p.full_name])),
    etapa: new Map(dados.etapas.map((e) => [e.id, e])),
  };
}

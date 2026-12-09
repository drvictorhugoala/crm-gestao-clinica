import { horasEntre } from "./datas";
import type { CardFunil, Consulta, Paciente } from "./tipos";

/** Fichas criadas nos últimos 7 dias. */
export function novosContatosNaSemana(pacientes: Paciente[], agora: Date): number {
  return pacientes.filter((p) => {
    const horas = horasEntre(p.created_at, agora);
    return horas >= 0 && horas < 7 * 24;
  }).length;
}

/**
 * Taxa de comparecimento nos últimos 30 dias:
 * realizadas dividido por (realizadas + faltas).
 * Devolve null quando não há consulta realizada nem falta no período.
 */
export function taxaDeComparecimento(consultas: Consulta[], agora: Date): number | null {
  const noPeriodo = consultas.filter((c) => {
    const horas = horasEntre(c.starts_at, agora);
    return horas >= 0 && horas < 30 * 24;
  });
  const realizadas = noPeriodo.filter((c) => c.status === "realizada").length;
  const faltas = noPeriodo.filter((c) => c.status === "faltou").length;
  if (realizadas + faltas === 0) return null;
  return realizadas / (realizadas + faltas);
}

/** Pacientes cujo card está na etapa "Compareceu", ainda sem retorno marcado. */
export function pacientesSemRetornoMarcado(cards: CardFunil[], etapaCompareceuId: string): number {
  return new Set(
    cards.filter((c) => c.stage_id === etapaCompareceuId).map((c) => c.patient_id),
  ).size;
}

export function formatarPercentual(valor: number | null): string {
  if (valor === null) return "sem dados";
  return `${Math.round(valor * 100)}%`;
}

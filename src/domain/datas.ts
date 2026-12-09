/** Funções puras de data, sempre no fuso da clínica. */

const HORA_MS = 60 * 60 * 1000;
const DIA_MS = 24 * HORA_MS;

/** Dia do calendário (AAAA-MM-DD) de um instante, no fuso informado. */
export function diaNoFuso(instante: Date | string, fuso: string): string {
  const data = typeof instante === "string" ? new Date(instante) : instante;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: fuso,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(data);
}

/** Soma dias a um dia de calendário (AAAA-MM-DD). */
export function somarDias(dia: string, dias: number): string {
  const [a, m, d] = dia.split("-").map(Number);
  const base = Date.UTC(a, m - 1, d) + dias * DIA_MS;
  return new Date(base).toISOString().slice(0, 10);
}

/** Segunda-feira da semana de um dia (AAAA-MM-DD). */
export function segundaDaSemana(dia: string): string {
  const [a, m, d] = dia.split("-").map(Number);
  const semana = new Date(Date.UTC(a, m - 1, d)).getUTCDay(); // 0 = domingo
  const voltar = semana === 0 ? 6 : semana - 1;
  return somarDias(dia, -voltar);
}

export function horasEntre(inicio: Date | string, fim: Date | string): number {
  const a = typeof inicio === "string" ? new Date(inicio).getTime() : inicio.getTime();
  const b = typeof fim === "string" ? new Date(fim).getTime() : fim.getTime();
  return (b - a) / HORA_MS;
}

export function formatarHora(instante: string, fuso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: fuso,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(instante));
}

export function formatarDataHora(instante: string, fuso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: fuso,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(instante));
}

/** Rótulo de um dia de calendário, como "seg., 07/12". */
export function rotuloDia(dia: string): string {
  const [a, m, d] = dia.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  }).format(new Date(Date.UTC(a, m - 1, d)));
}

/** Diferença, em minutos, entre o horário do fuso e o UTC num instante. */
function deslocamentoMinutos(instante: Date, fuso: string): number {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: fuso,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instante);
  const v = (t: string) => Number(partes.find((p) => p.type === t)?.value);
  const comoUtc = Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"), v("second"));
  return Math.round((comoUtc - instante.getTime()) / 60000);
}

/** Instante (ISO) da meia-noite de um dia de calendário, no fuso informado. */
export function inicioDoDia(dia: string, fuso: string): string {
  const [a, m, d] = dia.split("-").map(Number);
  const meiaNoiteUtc = Date.UTC(a, m - 1, d);
  const desloc = deslocamentoMinutos(new Date(meiaNoiteUtc), fuso);
  return new Date(meiaNoiteUtc - desloc * 60000).toISOString();
}

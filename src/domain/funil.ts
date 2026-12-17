import { horasEntre } from "./datas";
import type { CardFunil, EtapaFunil } from "./tipos";

/** Motivos de perda iniciais, do guia (Etapa 6). A recepção pode revisar. */
export const MOTIVOS_DE_PERDA = [
  "Não respondeu",
  "Financeiro",
  "Horário",
  "Convênio não atendido",
  "Foi para outro serviço",
  "Outro",
] as const;

/**
 * Card atrasado: passou do prazo da etapa.
 * Etapa sem prazo definido, ou etapa final (ganho ou perdido), nunca atrasa.
 */
export function estaAtrasado(card: CardFunil, etapa: EtapaFunil, agora: Date): boolean {
  if (etapa.is_won || etapa.is_lost) return false;
  if (etapa.sla_hours === null) return false;
  return horasEntre(card.stage_updated_at, agora) > etapa.sla_hours;
}

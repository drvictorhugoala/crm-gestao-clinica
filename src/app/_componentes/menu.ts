import type { Area } from "@/domain/recorte";

export interface ItemMenu {
  href: string;
  rotulo: string;
  area: Area;
}

export const MENU_NUCLEO: ItemMenu[] = [
  { href: "/", rotulo: "Visão do dia", area: "visao-do-dia" },
  { href: "/agenda", rotulo: "Agenda", area: "agenda" },
  { href: "/pacientes", rotulo: "Pacientes", area: "pacientes" },
  { href: "/funil", rotulo: "Funil", area: "funil" },
  { href: "/tarefas", rotulo: "Tarefas", area: "tarefas" },
  { href: "/equipe", rotulo: "Equipe", area: "equipe" },
  { href: "/auditoria", rotulo: "Auditoria", area: "auditoria" },
];

export interface ModuloOpcional {
  slug: string;
  rotulo: string;
  etapa: number;
  descricao: string;
  /** Área usada para decidir quem vê o módulo no menu. */
  area: Area;
}

/** Módulos opcionais do guia. Nenhum construído ainda. */
export const MODULOS_OPCIONAIS: ModuloOpcional[] = [
  { slug: "exames", rotulo: "Fila de exames", etapa: 10, area: "pacientes", descricao: "Exame, paciente, médico, sala, prazo e situação. O resultado fica no prontuário." },
  { slug: "cirurgias", rotulo: "Jornada de cirurgias", etapa: 10, area: "pacientes", descricao: "Oito fases, cada uma com prazo e responsável, da consulta ao pós-operatório." },
  { slug: "encaminhamentos", rotulo: "Encaminhamentos", etapa: 10, area: "pacientes", descricao: "De qual médico, para qual médico, situação e observação curta." },
  { slug: "documentos", rotulo: "Documentos", etapa: 10, area: "pacientes", descricao: "Biblioteca por categoria, com acesso conferido no servidor antes de abrir o Drive." },
  { slug: "financeiro", rotulo: "Financeiro", etapa: 11, area: "financeiro", descricao: "Caixa da clínica (Livro 1) e produção dos médicos (Livro 2), lado a lado e nunca somados." },
  { slug: "ia", rotulo: "IA no CRM", etapa: 13, area: "pacientes", descricao: "Resumo da ficha e sugestão de próximo passo, sempre com clique humano." },
];

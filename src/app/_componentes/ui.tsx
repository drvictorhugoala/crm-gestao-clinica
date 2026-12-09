import { redirect } from "next/navigation";
import type { ReactNode } from "react";

export function Titulo({ titulo, descricao, acoes }: { titulo: string; descricao?: string; acoes?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-semibold text-marca-azul">{titulo}</h1>
        {/* Régua dourada (forma decorativa, permitida sobre claro). */}
        <span aria-hidden className="mt-2 block h-[3px] w-14 bg-marca-dourado" />
        {descricao ? <p className="mt-1 text-sm text-marca-azul-medio">{descricao}</p> : null}
      </div>
      {acoes ? <div className="flex flex-wrap gap-2">{acoes}</div> : null}
    </div>
  );
}

export function Cartao({ titulo, children, className = "" }: { titulo?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[20px] border border-marca-azul/10 bg-white p-4 ${className}`}>
      {titulo ? <h2 className="font-display mb-3 text-sm font-semibold text-marca-azul-medio">{titulo}</h2> : null}
      {children}
    </section>
  );
}

export function Selo({ children, cor = "bg-marca-azul/5 text-marca-azul-medio ring-marca-azul/15" }: { children: ReactNode; cor?: string }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${cor}`}>
      {children}
    </span>
  );
}

export function SeloAtrasado() {
  return <Selo cor="bg-rose-50 text-rose-700 ring-rose-200">Atrasado</Selo>;
}

/** Botão de ação que ainda não funciona nesta etapa. */
export function BotaoFuturo({ children, etapa }: { children: ReactNode; etapa: number }) {
  return (
    <button
      type="button"
      disabled
      title={`Funciona a partir da Etapa ${etapa}`}
      className="cursor-not-allowed rounded-full border border-dashed border-marca-azul/30 bg-white px-3 py-1.5 text-sm text-marca-azul-medio"
    >
      {children} <span className="text-xs">(Etapa {etapa})</span>
    </button>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="text-sm text-marca-azul-medio">{children}</p>;
}

export function Aviso({ children }: { children: ReactNode }) {
  return (
    <div className="mb-4 rounded-[20px] border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
      {children}
    </div>
  );
}

/**
 * Sem acesso: sem login vai para a página de entrada; sem configuração
 * completa, avisa e não mostra nada.
 */
export function AcessoIndisponivel({ motivo }: { motivo: "configuracao" | "login" | null }) {
  if (motivo !== "configuracao") redirect("/entrar");
  return (
    <div className="mx-auto mt-10 max-w-md rounded-[20px] border border-marca-azul/10 bg-white p-6 text-center">
      <h1 className="font-display text-lg font-semibold text-marca-azul">Acesso indisponível</h1>
      <p className="mt-2 text-sm text-marca-azul-medio">
        A configuração do sistema está incompleta, então ninguém entra. Confira as variáveis do arquivo .env.
      </p>
    </div>
  );
}

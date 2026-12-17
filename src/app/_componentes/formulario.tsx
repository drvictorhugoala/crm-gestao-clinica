"use client";

import { useActionState, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

export interface EstadoForm {
  erro?: string;
  ok?: string;
  /** Link de primeiro acesso gerado no convite (mostrado uma vez). */
  link?: string;
}

export type AcaoForm = (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;

export function Campo({
  nome, rotulo, tipo = "text", obrigatorio = true, autoComplete, children,
}: {
  nome: string; rotulo: string; tipo?: string; obrigatorio?: boolean; autoComplete?: string; children?: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium text-marca-azul">{rotulo}</span>
      {children ?? (
        <input
          name={nome}
          type={tipo}
          required={obrigatorio}
          autoComplete={autoComplete}
          className="rounded-lg border border-marca-azul/20 bg-white px-3 py-2 text-marca-azul"
        />
      )}
    </label>
  );
}

export function BotaoEnviar({ children, discreto = false }: { children: ReactNode; discreto?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={
        discreto
          ? "rounded-lg px-2.5 py-1 text-xs font-medium text-marca-azul ring-1 ring-marca-azul/20 hover:bg-marca-offwhite disabled:opacity-60"
          : "rounded-full bg-marca-azul px-4 py-2 text-sm font-medium text-white hover:bg-marca-azul/90 disabled:opacity-60"
      }
    >
      {pending ? "Aguarde…" : children}
    </button>
  );
}

function Mensagens({ estado }: { estado: EstadoForm }) {
  return (
    <>
      {estado.erro ? <p role="alert" className="text-sm text-rose-700">{estado.erro}</p> : null}
      {estado.ok ? <p role="status" className="text-sm text-emerald-800">{estado.ok}</p> : null}
      {estado.link ? <LinkParaCopiar link={estado.link} /> : null}
    </>
  );
}

function LinkParaCopiar({ link }: { link: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-marca-azul/15 bg-marca-offwhite p-3 text-sm">
      <p className="text-marca-azul">
        Link de primeiro acesso. Mande só para a pessoa convidada (por exemplo, pelo WhatsApp). Ele vale por pouco tempo e funciona uma vez.
      </p>
      <input readOnly value={link} className="w-full rounded-lg border border-marca-azul/20 bg-white px-2 py-1 text-xs text-marca-azul" onFocus={(e) => e.currentTarget.select()} />
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(link);
          setCopiado(true);
        }}
        className="self-start rounded-lg px-2.5 py-1 text-xs font-medium text-marca-azul ring-1 ring-marca-azul/20 hover:bg-white"
      >
        {copiado ? "Copiado" : "Copiar link"}
      </button>
    </div>
  );
}

/** Formulário ligado a uma ação do servidor, com mensagens de erro e sucesso. */
export function Formulario({
  acao, children, className = "flex flex-col gap-3", ocultos,
}: {
  acao: AcaoForm; children: ReactNode; className?: string; ocultos?: Record<string, string>;
}) {
  const [estado, enviar] = useActionState(acao, {});
  return (
    <form action={enviar} className={className}>
      {ocultos ? Object.entries(ocultos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />) : null}
      {children}
      <Mensagens estado={estado} />
    </form>
  );
}

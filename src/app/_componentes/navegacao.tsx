"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface ItemNavegacao {
  href: string;
  rotulo: string;
  extra?: string;
}

export function Navegacao({ nucleo, opcionais }: { nucleo: ItemNavegacao[]; opcionais: ItemNavegacao[] }) {
  const caminho = usePathname();
  const ativo = (href: string) => (href === "/" ? caminho === "/" : caminho.startsWith(href));
  const classe = (href: string) =>
    `flex items-center justify-between rounded-lg border-l-4 px-3 py-2 text-sm ${
      ativo(href)
        ? "border-marca-dourado bg-white/10 font-semibold text-white"
        : "border-transparent text-white/85 hover:bg-white/5 hover:text-white"
    }`;

  return (
    <nav className="flex flex-col gap-6">
      <ul className="flex flex-col gap-1">
        {nucleo.map((i) => (
          <li key={i.href}>
            <Link href={i.href} className={classe(i.href)}>
              {i.rotulo}
            </Link>
          </li>
        ))}
      </ul>
      <div>
        <p className="px-3 pb-2 font-display text-xs font-semibold uppercase tracking-[0.14em] text-marca-dourado-claro">
          Módulos opcionais
        </p>
        <ul className="flex flex-col gap-1">
          {opcionais.map((i) => (
            <li key={i.href}>
              <Link href={i.href} className={classe(i.href)}>
                {i.rotulo}
                {i.extra ? <span className="text-[11px] text-white/70">{i.extra}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

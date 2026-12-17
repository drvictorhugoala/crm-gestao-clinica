"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

/** Espera depois da última tecla antes de buscar (guia: 300 ms). */
export const ESPERA_BUSCA_MS = 300;

/** Busca enquanto digita: telefone pelas variantes, o resto por nome ou e-mail. */
export function Busca({ inicial }: { inicial: string }) {
  const router = useRouter();
  const [texto, setTexto] = useState(inicial);
  const [buscando, iniciar] = useTransition();
  const primeira = useRef(true);

  useEffect(() => {
    if (primeira.current) {
      primeira.current = false;
      return;
    }
    const espera = setTimeout(() => {
      const t = texto.trim();
      iniciar(() => router.replace(t ? `/pacientes?busca=${encodeURIComponent(t)}` : "/pacientes", { scroll: false }));
    }, ESPERA_BUSCA_MS);
    return () => clearTimeout(espera);
  }, [texto, router]);

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <label htmlFor="busca" className="sr-only">
        Buscar paciente
      </label>
      <input
        id="busca"
        type="search"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Nome, telefone ou e-mail"
        autoComplete="off"
        className="w-80 rounded-full border border-marca-azul/10 bg-white px-3 py-1.5 text-sm"
      />
      <p className="text-xs text-marca-azul-medio" aria-live="polite">
        {buscando ? "Buscando…" : "Telefone acha a ficha com ou sem o nono dígito. Sem DDD, vale o DDD da clínica."}
      </p>
    </div>
  );
}

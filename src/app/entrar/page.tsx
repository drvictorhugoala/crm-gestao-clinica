import type { Metadata } from "next";
import { Suspense } from "react";
import { BotaoEnviar, Campo, Formulario } from "../_componentes/formulario";
import { entrar } from "./acoes";

export const metadata: Metadata = { title: "Entrar · CRM da clínica" };

async function AvisoDoLink({ searchParams }: { searchParams: PageProps<"/entrar">["searchParams"] }) {
  const { link } = await searchParams;
  if (link !== "invalido") return null;
  return (
    <p role="alert" className="mb-3 text-sm text-rose-700">
      Esse link de acesso não vale mais (ele expira e funciona uma vez). Peça um novo ao gestor.
    </p>
  );
}

export default function Entrar({ searchParams }: PageProps<"/entrar">) {
  return (
    <div className="mx-auto mt-10 max-w-sm rounded-[20px] border border-marca-azul/10 bg-white p-6">
      <h1 className="font-display text-lg font-semibold text-marca-azul">Entrar</h1>
      <p className="mb-4 mt-1 text-sm text-marca-azul-medio">Só entra quem foi convidado pela clínica.</p>
      <Suspense fallback={null}>
        <AvisoDoLink searchParams={searchParams} />
      </Suspense>
      <Formulario acao={entrar}>
        <Campo nome="email" rotulo="E-mail" tipo="email" autoComplete="username" />
        <Campo nome="senha" rotulo="Senha" tipo="password" autoComplete="current-password" />
        <BotaoEnviar>Entrar</BotaoEnviar>
      </Formulario>
    </div>
  );
}

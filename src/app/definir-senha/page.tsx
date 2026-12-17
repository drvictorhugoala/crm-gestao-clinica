import type { Metadata } from "next";
import { SENHA_MINIMA } from "@/domain/equipe";
import { BotaoEnviar, Campo, Formulario } from "../_componentes/formulario";
import { definirSenha } from "./acoes";

export const metadata: Metadata = { title: "Criar senha · CRM da clínica" };

export default function DefinirSenha() {
  return (
    <div className="mx-auto mt-10 max-w-sm rounded-[20px] border border-marca-azul/10 bg-white p-6">
      <h1 className="font-display text-lg font-semibold text-marca-azul">Criar a sua senha</h1>
      <p className="mb-4 mt-1 text-sm text-marca-azul-medio">Use pelo menos {SENHA_MINIMA} caracteres.</p>
      <Formulario acao={definirSenha}>
        <Campo nome="senha" rotulo="Nova senha" tipo="password" autoComplete="new-password" />
        <Campo nome="confirmacao" rotulo="Repita a senha" tipo="password" autoComplete="new-password" />
        <BotaoEnviar>Salvar e entrar</BotaoEnviar>
      </Formulario>
    </div>
  );
}

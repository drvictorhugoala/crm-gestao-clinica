import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { carregarAmbiente } from "@/server/sessao";
import { SENHA_MINIMA } from "@/domain/equipe";
import Carregando from "../_componentes/carregando";
import { BotaoEnviar, Campo, Formulario } from "../_componentes/formulario";
import { existeGestor } from "@/server/primeiro-gestor";
import { criarPrimeiroGestor } from "./acoes";

export const metadata: Metadata = { title: "Primeiro acesso do gestor · CRM da clínica" };

async function ConfigurarConteudo() {
  await io(); // lê o banco a cada pedido
  const amb = await carregarAmbiente();
  // Sem código no .env, ou com gestor já criado: a página não existe.
  if (!amb || !amb.config.codigoPrimeiroGestor || (await existeGestor(amb.banco, amb.org.id))) notFound();
  return (
    <div className="mx-auto mt-10 max-w-sm rounded-[20px] border border-marca-azul/10 bg-white p-6">
      <h1 className="font-display text-lg font-semibold text-marca-azul">Criar o acesso do gestor</h1>
      <p className="mb-4 mt-1 text-sm text-marca-azul-medio">
        Página de uso único. Depois de criado o primeiro gestor, ela se desliga. Senha com pelo menos {SENHA_MINIMA} caracteres.
      </p>
      <Formulario acao={criarPrimeiroGestor}>
        <Campo nome="codigo" rotulo="Código de configuração (do arquivo .env)" tipo="password" autoComplete="off" />
        <Campo nome="nome" rotulo="Seu nome" autoComplete="name" />
        <Campo nome="email" rotulo="Seu e-mail" tipo="email" autoComplete="username" />
        <Campo nome="senha" rotulo="Senha" tipo="password" autoComplete="new-password" />
        <Campo nome="confirmacao" rotulo="Repita a senha" tipo="password" autoComplete="new-password" />
        <BotaoEnviar>Criar acesso</BotaoEnviar>
      </Formulario>
    </div>
  );
}

export default function Configurar() {
  return (
    <Suspense fallback={<Carregando />}>
      <ConfigurarConteudo />
    </Suspense>
  );
}

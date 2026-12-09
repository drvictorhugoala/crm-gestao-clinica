import Link from "next/link";

export default function NaoEncontrado() {
  return (
    <div className="mx-auto max-w-md rounded-[20px] border border-marca-azul/10 bg-white p-6 text-center">
      <h1 className="font-display text-lg font-semibold text-marca-azul">Não encontrado</h1>
      <p className="mt-2 text-sm text-marca-azul-medio">Esta página não existe ou não está disponível para o seu perfil.</p>
      <Link href="/" className="mt-4 inline-block text-sm underline">
        Voltar para a visão do dia
      </Link>
    </div>
  );
}

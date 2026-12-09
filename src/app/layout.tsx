import type { Metadata } from "next";
import { Inter, Poppins } from "next/font/google";
import { Suspense } from "react";
import { Cabecalho } from "./_componentes/cabecalho";
import { Menu } from "./_componentes/menu-lateral";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "CRM e gestão da clínica",
  description: "Relacionamento e gestão da clínica. Não é prontuário.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${poppins.variable} h-full antialiased`}>
      <body className="flex min-h-full font-sans">
        <aside className="flex w-60 shrink-0 flex-col bg-marca-azul px-3 py-5 text-white">
          <div className="mb-6 flex items-center gap-3 px-2">
            {/* Ícone dourado sobre azul: versão indicada no manual. Altura mínima de 48 px. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/marca/logo-icone-dourado.svg" alt="" width={33} height={48} className="h-12 w-auto" />
            <div>
              <p className="font-display text-base font-semibold leading-tight">CRM da clínica</p>
              <p className="text-xs text-white/80">Não é prontuário</p>
            </div>
          </div>
          <Suspense fallback={null}>
            <Menu />
          </Suspense>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex flex-wrap items-center justify-end gap-3 border-b border-marca-azul/10 bg-white px-8 py-3">
            <Suspense fallback={null}>
              <Cabecalho />
            </Suspense>
          </header>
          <main className="flex-1 p-8">{children}</main>
        </div>
      </body>
    </html>
  );
}

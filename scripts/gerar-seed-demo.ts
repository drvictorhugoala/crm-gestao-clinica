/**
 * Gera supabase/seed/02_demo_ficticio.sql a partir dos dados fictícios.
 * Uso: npm run seed:demo:gerar
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { gerarDadosFicticios } from "../src/data/ficticio";
import { gerarSqlDemo } from "../src/data/seed-demo";

// Âncora fixa: meio-dia em São Paulo. O SQL gerado não depende do dia em que
// este script roda; as datas são recalculadas pelo banco no dia da carga.
const ancora = new Date("2026-12-09T15:00:00Z");
const destino = join(process.cwd(), "supabase", "seed", "02_demo_ficticio.sql");
writeFileSync(destino, gerarSqlDemo(gerarDadosFicticios(ancora), ancora));
console.log(`Gerado: ${destino}`);

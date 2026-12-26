// Pruebas de la lógica clínica sin dependencias nuevas: carga TypeScript con el compilador que ya usa el
// proyecto y resuelve el alias "@/". Uso: npm test (node --import ./scripts/test/register.mjs --test …).
import { register } from "node:module";
register("./loader.mjs", import.meta.url);

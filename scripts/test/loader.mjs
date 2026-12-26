import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "../../src");
const EXT = ["", ".ts", ".tsx", "/index.ts"];

// Las pruebas no tocan Firebase: el registro compartido se prueba contra un servidor de mentira.
const FAKES = { "@/lib/firebase/pairing": join(SRC, "lib/baby/__tests__/fakes/pairing.ts") };

const find = (base) => EXT.map((e) => base + e).find((f) => existsSync(f) && /\.tsx?$/.test(f));

export async function resolve(specifier, context, next) {
  if (FAKES[specifier]) return { url: pathToFileURL(FAKES[specifier]).href, shortCircuit: true };
  const base = specifier.startsWith("@/")
    ? join(SRC, specifier.slice(2))
    : specifier.startsWith(".") && context.parentURL?.startsWith("file:")
      ? join(dirname(fileURLToPath(context.parentURL)), specifier)
      : null;
  const file = base && find(base);
  return file ? { url: pathToFileURL(file).href, shortCircuit: true } : next(specifier, context);
}

export async function load(url, context, next) {
  if (!/\.tsx?(?:\?|$)/.test(url)) return next(url, context);
  const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  return { format: "module", source: outputText, shortCircuit: true };
}

// Resolve hook for the tests that load a copy file (src/i18n/*.ts): those
// import through the "@/…" alias of tsconfig.json, which Node does not know.
// "@/lib/i18n" becomes src/lib/i18n.ts. Registered with module.register()
// by the test that needs it; not a test itself.

import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src");

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    const file = path.join(SRC, `${specifier.slice(2)}.ts`);
    return nextResolve(pathToFileURL(file).href, context);
  }
  return nextResolve(specifier, context);
}

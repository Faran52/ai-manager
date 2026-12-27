import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

const source = fileURLToPath(new URL('./desktopPreload.ts', import.meta.url));
const target = fileURLToPath(new URL('../dist/desktopPreload.cjs', import.meta.url));
const { outputText } = ts.transpileModule(readFileSync(source, 'utf8'), {
  fileName: source,
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2023,
  },
});

writeFileSync(target, outputText);

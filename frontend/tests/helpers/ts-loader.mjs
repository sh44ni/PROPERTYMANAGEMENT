import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const HELPERS_DIR = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(HELPERS_DIR, '..', '..');
const SRC_DIR = path.join(FRONTEND_DIR, 'src');

const CANDIDATE_EXTS = ['.ts', '.tsx', '.mts', '.mjs', '.js'];

function resolveFileCandidate(basePath) {
  if (fs.existsSync(basePath) && fs.statSync(basePath).isFile()) {
    return basePath;
  }
  for (const ext of CANDIDATE_EXTS) {
    const withExt = `${basePath}${ext}`;
    if (fs.existsSync(withExt) && fs.statSync(withExt).isFile()) {
      return withExt;
    }
  }
  for (const idx of ['index.ts', 'index.tsx', 'index.mts', 'index.js']) {
    const indexPath = path.join(basePath, idx);
    if (fs.existsSync(indexPath) && fs.statSync(indexPath).isFile()) {
      return indexPath;
    }
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'next/server') {
    return nextResolve('next/server.js', context);
  }
  if (specifier === 'next/headers') {
    return { shortCircuit: true, url: 'telal-mock://next/headers' };
  }
  if (specifier === 'resend') {
    return { shortCircuit: true, url: 'telal-mock://resend' };
  }

  if (specifier.startsWith('@/')) {
    const target = resolveFileCandidate(path.join(SRC_DIR, specifier.slice(2)));
    if (target) {
      return { shortCircuit: true, url: pathToFileURL(target).href };
    }
  }

  if (
    (specifier.startsWith('./') || specifier.startsWith('../')) &&
    context.parentURL?.startsWith('file://')
  ) {
    const parentPath = fileURLToPath(context.parentURL);
    if (parentPath.startsWith(FRONTEND_DIR) && !parentPath.includes(`${path.sep}node_modules${path.sep}`)) {
      const target = resolveFileCandidate(path.resolve(path.dirname(parentPath), specifier));
      if (target) {
        return { shortCircuit: true, url: pathToFileURL(target).href };
      }
    }
  }

  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url === 'telal-mock://next/headers') {
    return {
      format: 'module',
      shortCircuit: true,
      source: `
        export async function cookies() {
          const map = globalThis.__telalTestCookies || {};
          return {
            get(name) {
              const value = map[name];
              return value !== undefined ? { name, value } : undefined;
            },
            has(name) {
              return map[name] !== undefined;
            },
          };
        }
      `,
    };
  }

  if (url === 'telal-mock://resend') {
    return {
      format: 'module',
      shortCircuit: true,
      source: `
        export class Resend {
          constructor(apiKey) {
            this.apiKey = apiKey;
            this.emails = {
              send: async (payload) => {
                if (typeof globalThis.__telalMockResendSend === 'function') {
                  return globalThis.__telalMockResendSend(payload, apiKey);
                }
                return { data: { id: 'mock-email-id' }, error: null };
              },
            };
          }
        }
      `,
    };
  }

  if (url.startsWith('file://') && (url.endsWith('.ts') || url.endsWith('.tsx') || url.endsWith('.mts'))) {
    const filePath = fileURLToPath(url);
    const sourceText = fs.readFileSync(filePath, 'utf8');
    const { outputText } = ts.transpileModule(sourceText, {
      fileName: filePath,
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
        resolveJsonModule: true,
      },
    });
    return { format: 'module', shortCircuit: true, source: outputText };
  }

  return nextLoad(url, context);
}

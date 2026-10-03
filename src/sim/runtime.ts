/**
 * Pyodide runtime hosting the reference eggscript package (vendored under
 * public/eggscript). The simulator and the exporters run the actual
 * reference implementation - no semantic drift.
 */
export interface PyodideApi {
  FS: {
    writeFile(path: string, data: string | Uint8Array): void;
    mkdirTree(path: string): void;
    readFile(path: string, opts?: { encoding?: 'binary' | 'utf8' }): Uint8Array | string;
    unlink(path: string): void;
    readdir(path: string): string[];
  };
  runPython(code: string): unknown;
  globals: { get(key: string): unknown; set(key: string, value: unknown): void };
}

export interface Runtime {
  pyodide: PyodideApi;
}

type FileText = (path: string) => Promise<string> | string;

/**
 * @param indexUrl where pyodide.asm.wasm / python_stdlib.zip live
 * @param readManifest returns the manifest.json contents (list of paths)
 * @param readFile returns the text of one vendored python file
 */
import { PY_GLUE } from './glue';

export async function loadRuntime(
  indexUrl: string,
  readManifest: FileText,
  readFile: FileText,
): Promise<Runtime> {
  const mod = (await import('pyodide')) as unknown as Record<string, unknown>;
  // CJS (node/vitest) exposes loadPyodide directly, ESM under .default
  const loader = (mod.loadPyodide ?? mod.default ?? mod) as (o?: { indexURL: string }) => Promise<PyodideApi>;
  const pyodide = await loader(indexUrl ? { indexURL: indexUrl } : undefined);

  const manifest = JSON.parse(String(await readManifest('manifest.json'))) as string[];
  pyodide.FS.mkdirTree('/home/web');
  for (const rel of manifest) {
    const content = await readFile(rel);
    const target = `/home/web/${rel}`;
    const dir = target.slice(0, target.lastIndexOf('/'));
    pyodide.FS.mkdirTree(dir);
    pyodide.FS.writeFile(target, content);
  }

  pyodide.runPython(PY_GLUE);

  return { pyodide };
}

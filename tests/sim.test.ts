// @vitest-environment node
/**
 * The eggscript brain, tested in-process. The browser runs the exact same
 * python glue inside the Web Worker (src/sim/glue.ts + src/export/exporter.ts),
 * so these tests cover the worker's semantics too.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadRuntime, type PyodideApi } from '../src/sim/runtime';
import { addExportGlue } from '../src/export/exporter';

const ROOT = join(__dirname, '..');
const BASE = join(ROOT, 'public/eggscript');

async function brain(): Promise<PyodideApi> {
  const read = (p: string) => Promise.resolve(readFileSync(join(BASE, p), 'utf8'));
  const rt = await loadRuntime(join(ROOT, 'node_modules/pyodide') + '/', read, read);
  addExportGlue(rt.pyodide);
  return rt.pyodide;
}

function call(pyodide: PyodideApi, fn: string, ...args: unknown[]): unknown {
  const g = pyodide.globals as unknown as { get(k: string): (...a: unknown[]) => unknown };
  return g.get(fn)(...args);
}

describe('eggscript brain (worker glue)', () => {
  it('loads a script, answers, misses, and lists try-sayings', async () => {
    const pyodide = await brain();
    const fixture = readFileSync(join(ROOT, 'fixtures/say_hello.eggscript'), 'utf8');
    pyodide.FS.writeFile('/tmp/skill.eggscript', fixture);
    call(pyodide, '_load', '/tmp/skill.eggscript');

    const [replies, intentName] = JSON.parse(
      call(pyodide, '_say', 'hello', 1) as string,
    ) as [string[], string | null];
    expect(intentName).toBe('hello');
    expect(replies).toEqual(['hello there']);

    const miss = JSON.parse(call(pyodide, '_say', 'gibberish nonsense', 2) as string);
    expect(miss).toEqual([[], null]);

    expect(JSON.parse(call(pyodide, '_try_sayings') as string)).toEqual(['hello']);
  }, 120_000);

  it('exports an OVOS skill zip and a chatbot zip from the generated file', async () => {
    const pyodide = await brain();
    const fixture = readFileSync(join(ROOT, 'fixtures/say_hello.eggscript'), 'utf8');
    pyodide.FS.writeFile('/tmp/export.eggscript', fixture);
    const skillB64 = call(pyodide, '_export_skill', '/tmp/export.eggscript') as string;
    expect(atob(skillB64).slice(0, 2)).toBe('PK');
    const chatB64 = call(pyodide, '_export_chatbot', '/tmp/export.eggscript') as string;
    expect(atob(chatB64).slice(0, 2)).toBe('PK');
  }, 120_000);
});

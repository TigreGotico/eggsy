// @vitest-environment node
/** M4: the pyodide runtime runs the reference eggscript interpreter. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Simulator } from '../src/sim/simulator';
import { loadRuntime } from '../src/sim/runtime';
import { addExportGlue } from '../src/export/exporter';

const ROOT = join(__dirname, '..');

describe('pyodide simulator', () => {
  it('loads the reference interpreter and answers from the generated file', async () => {
    const sim = new Simulator();
    const base = join(ROOT, 'public/eggscript');
    await sim.ready(
      (p: string) => Promise.resolve(readFileSync(join(base, p), 'utf8')),
      (p: string) => Promise.resolve(readFileSync(join(base, p), 'utf8')),
      join(ROOT, 'node_modules/pyodide') + '/',
    );
    const fixture = readFileSync(join(ROOT, 'fixtures/say_hello.eggscript'), 'utf8');
    sim.load(fixture);

    const reply = sim.say('hello');
    expect(reply.intentName).toBe('hello');
    expect(reply.replies).toEqual(['hello there']);

    const miss = sim.say('gibberish nonsense');
    expect(miss.intentName).toBeNull();
    expect(miss.replies).toEqual([]);

    expect(sim.trySayings()).toEqual(['hello']);
  }, 120_000);
});

describe('M5 exporters', () => {
  it('exports an OVOS skill zip and a chatbot zip from the generated file', async () => {
    const base = join(ROOT, 'public/eggscript');
    const rt = await loadRuntime(
      join(ROOT, 'node_modules/pyodide') + '/',
      (p: string) => Promise.resolve(readFileSync(join(base, p), 'utf8')),
      (p: string) => Promise.resolve(readFileSync(join(base, p), 'utf8')),
    );
    addExportGlue(rt.pyodide);
    const fixture = readFileSync(join(ROOT, 'fixtures/say_hello.eggscript'), 'utf8');
    rt.pyodide.FS.writeFile('/tmp/export.eggscript', fixture);
    const g = rt.pyodide.globals as unknown as { get(k: string): (...a: unknown[]) => unknown };
    const skillB64 = g.get('_export_skill')('/tmp/export.eggscript') as string;
    expect(typeof skillB64).toBe('string');
    expect(atob(skillB64).slice(0, 2)).toBe('PK'); // a real zip
    const chatB64 = g.get('_export_chatbot')('/tmp/export.eggscript') as string;
    expect(atob(chatB64).slice(0, 2)).toBe('PK');
  }, 120_000);
});

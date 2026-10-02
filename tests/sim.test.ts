// @vitest-environment node
/** M4: the pyodide runtime runs the reference eggscript interpreter. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Simulator } from '../src/sim/simulator';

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

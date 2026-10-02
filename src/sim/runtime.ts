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
  /** run python glue once */
  ensureGlue(): void;
}

type FileText = (path: string) => Promise<string> | string;

/**
 * @param indexUrl where pyodide.asm.wasm / python_stdlib.zip live
 * @param readManifest returns the manifest.json contents (list of paths)
 * @param readFile returns the text of one vendored python file
 */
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

  pyodide.runPython(
    [
      'import sys',
      'sys.path.insert(0, "/home/web")',
      'import io, json, random',
      'from difflib import SequenceMatcher',
      'from eggscript.interpreters.cli import _match_intent',
      'from eggscript.interpreters.cli import CliInterpreter',
      '',
      'sim = CliInterpreter()',
      '_stdout = io.StringIO()',
      'sys.stdout = _stdout',
      '',
      'def _load(path):',
      '    sim.intents = {}',
      '    sim.active_layers = [1]',
      '    sim.session = {}',
      '    sim.load_eggscript_file(path)',
      '',
      'def _say(utt, seed):',
      '    random.seed(seed)',
      '    _stdout.seek(0)',
      '    _stdout.truncate(0)',
      '    intent, slots = sim.get_best_intent(utt)',
      '    if intent is None:',
      '        return json.dumps([[], None])',
      '    if _match_intent(utt, intent) is None:',
      '        # only a weak fuzzy match - be honest with the kid (spec 6.4)',
      '        score = max((SequenceMatcher(None, utt.strip().lower(), u.lower()).ratio() for u in intent.utterances), default=0.0)',
      '        if score < 0.49:',
      '            return json.dumps([[], None])',
      '    sim.execute_intent(intent, slots)',
      '    lines = [l[len("bot: "):] for l in _stdout.getvalue().splitlines() if l.startswith("bot: ")]',
      '    return json.dumps([lines, intent.name])',
      '',
      'def _try_sayings():',
      '    out = []',
      '    for i in sim.active_intents:',
      '        if i.utterances:',
      '            out.append(i.utterances[0])',
      '    return json.dumps(out)',
    ].join('\n'),
  );

  return { pyodide, ensureGlue: () => undefined };
}

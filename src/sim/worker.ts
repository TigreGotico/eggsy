/**
 * The eggscript brain, isolated in a Web Worker so a runaway Run-Python
 * block ("while True: ...") can be terminated and respawned instead of
 * freezing the page forever (visual-editor spec 7: codeTimeoutMs).
 *
 * Message protocol (all replies echo the request id):
 *   {type:'init', base}                     -> {ok}
 *   {type:'load', text}                      -> {ok}
 *   {type:'say', utt, seed}                  -> {ok, replies, intentName}
 *   {type:'trySayings'}                      -> {ok, sayings}
 *   {type:'export', kind, text}              -> {ok, b64}
 */
import { loadRuntime, type PyodideApi } from './runtime';
import { addExportGlue } from '../export/exporter';

let pyodide: PyodideApi | null = null;
let boot: Promise<void> | null = null;

async function ensure(base: string): Promise<PyodideApi> {
  boot ??= (async () => {
    const fetchText = (p: string) => fetch(new URL(`eggscript/${p}`, base)).then((r) => r.text());
    const rt = await loadRuntime(new URL('./pyodide/', base).href, fetchText, fetchText);
    addExportGlue(rt.pyodide);
    pyodide = rt.pyodide;
  })();
  await boot;
  return pyodide!;
}

function fail(id: number, err: unknown): void {
  (self as unknown as Worker).postMessage({ id, ok: false, error: String(err) });
}

self.onmessage = async (event: MessageEvent) => {
  const data = event.data as {
    id: number;
    type: 'init' | 'load' | 'say' | 'trySayings' | 'export';
    base?: string;
    text?: string;
    utt?: string;
    seed?: number;
    kind?: 'skill' | 'chatbot';
  };
  const post = (payload: Record<string, unknown>) =>
    (self as unknown as Worker).postMessage({ id: data.id, ...payload });
  try {
    if (data.type === 'init') {
      if (!data.base) {
        throw new Error('missing base URL');
      }
      await ensure(data.base);
      post({ ok: true });
      return;
    }
    const py = await ensure('');
    const g = py.globals as unknown as {
      get(k: string): (...args: unknown[]) => unknown;
    };
    if (data.type === 'load') {
      py.FS.writeFile('/tmp/skill.eggscript', data.text ?? '');
      (g.get('_load') as (path: string) => void)('/tmp/skill.eggscript');
      post({ ok: true });
    } else if (data.type === 'say') {
      const raw = (g.get('_say') as (u: string, s: number) => string)(
        data.utt ?? '',
        data.seed ?? 0,
      );
      const [replies, intentName] = JSON.parse(raw) as [string[], string | null];
      post({ ok: true, replies, intentName });
    } else if (data.type === 'trySayings') {
      const sayings = JSON.parse(g.get('_try_sayings')() as string) as string[];
      post({ ok: true, sayings });
    } else if (data.type === 'export') {
      py.FS.writeFile('/tmp/export.eggscript', data.text ?? '');
      const fn = data.kind === 'chatbot' ? '_export_chatbot' : '_export_skill';
      const b64 = g.get(fn)('/tmp/export.eggscript') as string;
      post({ ok: true, b64 });
    }
  } catch (err) {
    fail(data.id, err);
  }
};

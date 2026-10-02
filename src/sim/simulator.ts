/**
 * Simulator pane logic (visual-editor spec section 6):
 * - always visible, "Try saying" strip from active intents' first utterances
 * - block flash ~400ms when a line is spoken
 * - explicit miss message when nothing matched
 */
import { loadRuntime, type PyodideApi } from './runtime';

export interface SimReply {
  replies: string[];
  intentName: string | null;
}

export class Simulator {
  private pyodide?: PyodideApi;
  private loading?: Promise<void>;
  private loadCount = 0;

  async ready(
    readManifest: (p: string) => Promise<string>,
    readFile: (p: string) => Promise<string>,
    indexUrl = './pyodide/',
  ): Promise<void> {
    this.loading ??= (async () => {
      const rt = await loadRuntime(indexUrl, readManifest, readFile);
      this.pyodide = rt.pyodide;
    })();
    await this.loading;
  }

  /** restart-on-edit semantics (spec 1.4): every load is a fresh run */
  load(text: string): void {
    if (!this.pyodide) {
      return;
    }
    this.pyodide.FS.writeFile('/tmp/skill.eggscript', text);
    const g = this.pyodide.globals as unknown as { get(k: string): (...args: unknown[]) => unknown };
    (g.get('_load') as (path: string) => void)('/tmp/skill.eggscript');
    this.loadCount++;
  }

  say(utt: string): SimReply {
    if (!this.pyodide) {
      return { replies: [], intentName: null };
    }
    const g = this.pyodide.globals as unknown as { get(k: string): (...args: unknown[]) => unknown };
    const raw = (g.get('_say') as (u: string, s: number) => string)(
      utt,
      this.loadCount * 1000 + utt.length,
    );
    const [replies, intentName] = JSON.parse(raw) as [string[], string | null];
    return { replies, intentName };
  }

  trySayings(): string[] {
    if (!this.pyodide) {
      return [];
    }
    const g = this.pyodide.globals as unknown as { get(k: string): () => unknown };
    return JSON.parse(g.get('_try_sayings')() as string) as string[];
  }
}

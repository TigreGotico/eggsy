/**
 * Browser-side simulator: the eggscript brain lives in a Web Worker
 * (see worker.ts). The say() call is guarded by codeTimeoutMs (spec 7):
 * a runaway Run-Python block terminates the worker and respawns it
 * instead of freezing the page.
 */
export interface SimReply {
  replies: string[];
  intentName: string | null;
}

export class SimulatorError extends Error {}
export class SimTimeout extends SimulatorError {}

type Pending = {
  resolve: (value: Record<string, unknown>) => void;
  reject: (err: Error) => void;
  timer?: ReturnType<typeof setTimeout>;
};

export class Simulator {
  private worker?: Worker;
  private seq = 0;
  private pending = new Map<number, Pending>();
  private booting?: Promise<void>;
  private loadCount = 0;
  /** spec 7: eggsy.simulator.codeTimeoutMs - kids' machines */
  codeTimeoutMs = 1000;

  async ready(): Promise<void> {
    this.booting ??= this.spawn();
    await this.booting;
  }

  private spawn(): Promise<void> {
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./worker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (event: MessageEvent) => {
        const data = event.data as { id: number; ok: boolean; error?: string } & Record<
          string,
          unknown
        >;
        const pending = this.pending.get(data.id);
        if (!pending) {
          return;
        }
        this.pending.delete(data.id);
        clearTimeout(pending.timer);
        if (data.ok) {
          pending.resolve(data);
        } else {
          pending.reject(new SimulatorError(data.error ?? 'the egg brain had a problem'));
        }
      };
      worker.onerror = (err) => {
        reject(new SimulatorError(err.message || 'the egg brain could not start'));
      };
      this.worker = worker;
      this.call(worker, 'init', { base: document.baseURI }).then(
        () => resolve(),
        (err) => reject(err),
      );
    });
  }

  private call(
    worker: Worker,
    type: string,
    payload: Record<string, unknown>,
    timeoutMs?: number,
  ): Promise<Record<string, unknown>> {
    return new Promise((resolve, reject) => {
      const id = ++this.seq;
      const pending: Pending = { resolve, reject };
      if (timeoutMs !== undefined) {
        pending.timer = setTimeout(() => {
          this.pending.delete(id);
          // the code never finished: kill the brain and wake a fresh one
          worker.terminate();
          this.worker = undefined;
          this.booting = this.spawn();
          this.booting.catch(() => undefined);
          reject(new SimTimeout('code took too long'));
        }, timeoutMs);
      }
      this.pending.set(id, pending);
      worker.postMessage({ id, type, ...payload });
    });
  }

  private req(type: string, payload: Record<string, unknown>, timeoutMs?: number): Promise<Record<string, unknown>> {
    if (!this.worker) {
      throw new SimulatorError('the egg brain is not awake yet');
    }
    return this.call(this.worker, type, payload, timeoutMs);
  }

  /** restart-on-edit semantics (spec 1.4): every load is a fresh run */
  async load(text: string): Promise<void> {
    await this.ready();
    await this.req('load', { text });
    this.loadCount++;
  }

  async say(utt: string): Promise<SimReply> {
    await this.ready();
    try {
      const res = await this.req(
        'say',
        { utt, seed: this.loadCount * 1000 + utt.length },
        this.codeTimeoutMs,
      );
      return {
        replies: res.replies as string[],
        intentName: (res.intentName as string | null) ?? null,
      };
    } catch (err) {
      if (err instanceof SimTimeout) {
        throw err;
      }
      // a respawn may have replaced the worker mid-flight: retry once
      await this.ready();
      const res = await this.req(
        'say',
        { utt, seed: this.loadCount * 1000 + utt.length },
        this.codeTimeoutMs,
      );
      return {
        replies: res.replies as string[],
        intentName: (res.intentName as string | null) ?? null,
      };
    }
  }

  async trySayings(): Promise<string[]> {
    await this.ready();
    const res = await this.req('trySayings', {});
    return res.sayings as string[];
  }

  async export(kind: 'skill' | 'chatbot', text: string): Promise<string> {
    await this.ready();
    const res = await this.req('export', { kind, text }, 30_000);
    return res.b64 as string;
  }
}

/**
 * Intent name generation - visual-editor spec 3.2:
 * "auto-generated from the first utterance's first three words, slugified,
 *  deduplicated with _2, _3 suffixes. The user never sees nor edits the name."
 */
export function slugifyIntent(text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean).slice(0, 3);
  const slug = words
    .join(' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return slug || 'intent';
}

/** Deduplicating allocator: first taker keeps the base name, later ones get _2, _3... */
export class NamePool {
  private used = new Map<string, number>();

  allocate(base: string): string {
    const count = this.used.get(base) ?? 0;
    this.used.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  }
}

/** Layer topics (spec 3.5): kids name topics, the editor maps to integers.
 *  The map is stable for the lifetime of the generator (and seeded by the
 *  importer so re-export is byte-identical). */
export class TopicMap {
  private byName = new Map<string, number>();
  private byInt = new Map<number, string>();

  allocate(topic: string): number {
    const key = topic.trim().toLowerCase() || 'topic';
    let n = this.byName.get(key);
    if (n === undefined) {
      // never reuse an integer that a seeded (imported) topic already owns
      n = 1 + Math.max(0, ...this.byInt.keys());
      this.byName.set(key, n);
      this.byInt.set(n, key);
    }
    return n;
  }

  /** importer: bind an existing integer to a topic name */
  seed(n: number, topic: string): void {
    this.byInt.set(n, topic);
    if (!this.byName.has(topic)) {
      this.byName.set(topic, n);
    }
  }

  topicOf(n: number): string | undefined {
    return this.byInt.get(n);
  }

  get size(): number {
    return this.byName.size;
  }
}

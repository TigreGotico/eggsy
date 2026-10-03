/**
 * Eggscript code generator - visual-editor spec section 4 (generation contract).
 *
 * 4.1 Determinism: same block tree -> byte-identical output. No timestamps,
 *     no random ordering: top blocks sort by (y, x), ties broken by block id.
 * 4.2 Order preservation: workspace top-to-bottom, left-to-right; stacks in
 *     stack order.
 * 4.3 Round-trip: output must parse with zero errors/warnings in the
 *     reference parser (checked by CI, not here).
 * 4.4 Comment hygiene: fixed header.
 * 4.5 Whitespace: formatter rules of ide.md 6.1 - single space after sigils,
 *     no trailing whitespace, one blank line between intents, exactly one
 *     trailing newline.
 */
import * as Blockly from 'blockly';
import { slugifyIntent, NamePool, TopicMap } from './slug';
import { namesAvailableAt } from '../blocks/definitions';

const ORDER_NONE = 99;
const SLOT_NAME_RE = /^[a-z_][a-z0-9_]*$/
const RESERVED = new Set(['scope', 'session', 'lang', 'intent', 'layer']);

export const EGGSY_VERSION = '0.1';
export const EGGSCRIPT_VERSION = '0.2';

export class GenerationError extends Error {}

type Block = Blockly.Block;

interface NamedBlock extends Block {
  getFieldValue(name: string): string;
}

export class EggscriptGenerator extends Blockly.Generator {
  readonly topics = new TopicMap();

  init(): void {
    // eggscript has no indentation levels (ide.md 6.1: leading whitespace on
    // structural lines is removed), so statementToCode must not prefix INDENT
    this.INDENT = '';
    (this as unknown as { isInitialized: boolean }).isInitialized = true;
  }

  constructor(name = 'Eggscript') {
    super(name);
    this.forBlock['bot_say'] = (block: Block): string => {
      return '- ' + this.speakLine(block, '-') + '\n';
    };
    this.forBlock['bot_say_sequence'] = (block: Block): string => {
      return '> ' + this.speakLine(block, '>') + '\n';
    };
    this.forBlock['slot_decl'] = (block: Block): [string, number] => {
      const name = (block.getFieldValue('NAME') ?? '').trim().toLowerCase();
      if (!name || !SLOT_NAME_RE.test(name)) {
        throw new GenerationError(
          `Slot names can only use lowercase letters, numbers and _ - got "${name}"`,
        );
      }
      if (RESERVED.has(name)) {
        throw new GenerationError(`"${name}" is a reserved word - pick another slot name`);
      }
      const type = block.getFieldValue('TYPE') ?? 'str';
      const optional = block.getFieldValue('OPTIONAL') === true
        || block.getFieldValue('OPTIONAL') === 'TRUE';
      const suffix = type === 'str' ? '' : `:${type}`;
      return [optional ? `{${name}${suffix}?}` : `{${name}${suffix}}`, ORDER_NONE];
    };
    this.forBlock['bot_say_alternates'] = (block: Block): string => {
      const host = block as Block & { rowCount: number };
      let out = '';
      for (let i = 0; i < host.rowCount; i++) {
        out += '- ' + this.lineToCode(block, `ROW${i}_LINE`, `ROW${i}_REF`) + '\n';
      }
      return out;
    };
    this.forBlock['bot_say_order'] = (block: Block): string => {
      const host = block as Block & { rowCount: number };
      let out = '';
      for (let i = 0; i < host.rowCount; i++) {
        out += '> ' + this.lineToCode(block, `ROW${i}_LINE`, `ROW${i}_REF`) + '\n';
      }
      return out;
    };
    this.forBlock['random_number'] = (block: Block): string => {
      const min = Number(block.getFieldValue('MIN') ?? 1);
      const max = Number(block.getFieldValue('MAX') ?? 10);
      if (!Number.isFinite(min) || !Number.isFinite(max) || min > max) {
        throw new GenerationError(
          'The random number block needs a small number first and a bigger one after it.',
        );
      }
      const prefix = noBraces(lineText(block.getFieldValue('PREFIX')), 'text the bot says');
      return (
        '\u0060\u0060\u0060\n' +
        `scope["eggsy_random"] = random.randint(${min}, ${max})` +
        '\n\u0060\u0060\u0060\n' +
        `- ${prefix} {eggsy_random}\n`
      );
    };
    this.forBlock['code_block'] = (block: Block): string => {
      // one Run-Python block = one line of python (kid-legible, and the
      // field is single-line); the fence wraps it per language spec
      const code = (block.getFieldValue('CODE') ?? '').replace(/\s+/g, ' ').trim();
      if (!code) {
        throw new GenerationError('A "Run Python" block is empty - take it out or write code in it.');
      }
      if (code.includes('\u0060')) {
        throw new GenerationError('A "Run Python" block cannot contain backticks - they would break the code box.');
      }
      return '\u0060\u0060\u0060\n' + code + '\n\u0060\u0060\u0060\n';
    };
    this.forBlock['enable_layer'] = (block: Block): string => {
      return `@enable ${this.topics.allocate(block.getFieldValue('TOPIC'))}\n`;
    };
    this.forBlock['disable_layer'] = (block: Block): string => {
      return `@disable ${this.topics.allocate(block.getFieldValue('TOPIC'))}\n`;
    };
    // v13 scrub_ signature: (block, code, thisOnly). Our blocks each end
    // with \n so plain concatenation is the join
    (this as unknown as { scrub_: unknown }).scrub_ = (
      block: Block,
      code: string,
      thisOnly?: boolean,
    ): string => {
      const next = block.nextConnection?.targetBlock();
      if (!next || thisOnly) {
        return code;
      }
      return code + this.blockToCode(next);
    };
    this.init();
  }

  /** Visual-editor spec 4.4 header. */
  header(): string {
    return (
      `// generated by Eggsy ${EGGSY_VERSION} for Eggscript ${EGGSCRIPT_VERSION}\n` +
      '// do not edit this file inside Eggsy \u2014 use the visual editor.\n'
    );
  }

  /** Top-level blocks in spec 4.2 order: top-to-bottom, left-to-right. */
  topBlocksSorted(workspace: Blockly.Workspace): Block[] {
    return workspace
      .getTopBlocks(true)
      .slice()
      .sort((a: Block, b: Block) => {
        const pa = a.getRelativeToSurfaceXY();
        const pb = b.getRelativeToSurfaceXY();
        const ya = pa?.y ?? 0;
        const yb = pb?.y ?? 0;
        if (ya !== yb) {
          return ya - yb;
        }
        const xa = pa?.x ?? 0;
        const xb = pb?.x ?? 0;
        if (xa !== xb) {
          return xa - xb;
        }
        return a.id < b.id ? -1 : 1;
      });
  }

  /**
   * The About block emits the @ directives. Spec 3.1 fixes their order and
   * says empty fields are omitted. The first About block in workspace order
   * wins; extra ones are ignored (spec: exactly one per script).
   */
  directives(workspace: Blockly.Workspace): string {
    const about = this.topBlocksSorted(workspace).find((b) => b.type === 'about_skill');
    if (!about) {
      return '';
    }
    const fields: Array<[string, string]> = [
      ['SKILL_NAME', '@name'],
      ['AUTHOR', '@author'],
      ['EMAIL', '@email'],
      ['LICENSE', '@license'],
    ];
    const lines: string[] = [];
    for (const [field, sigil] of fields) {
      const value = (about as NamedBlock).getFieldValue(field).trim();
      if (value) {
        lines.push(`${sigil} ${value}`);
      }
    }
    return lines.length ? lines.join('\n') + '\n' : '';
  }

  /** One - or > line: text plus an optional slot reference (spec 9.2). */
  speakLine(block: Block, sigil: string): string {
    return this.lineToCode(block, 'LINE', 'REF');
  }

  /** Shared line builder for single blocks and list-block rows. */
  lineToCode(block: Block, lineField: string, refInput: string): string {
    const text = noBraces(lineText(block.getFieldValue(lineField)), 'text the bot says');
    const refBlock = block.getInputTargetBlock?.(refInput);
    if (!refBlock) {
      return text;
    }
    if (refBlock.type !== 'slot_ref') {
      throw new GenerationError('Only a slot block can go next to a "Bot says" block');
    }
    const name = lineText(refBlock.getFieldValue('NAME')).toLowerCase();
    const declared = this.declaredSlots(block);
    if (!declared.includes(name)) {
      throw new GenerationError(
        `The slot "${name}" is not available here - declare it in a ` +
          `"the user says" row of this part first`,
      );
    }
    return `${text} {${name}}`.trim();
  }

  /** Slot names available here (spec 9.5): declared slots + earlier scope writes. */
  declaredSlots(block: Block): string[] {
    return namesAvailableAt(block);
  }

  /** Intent section including its auto-generated name (dedup across file). */
  intentSection(b: Block, names: NamePool): string {
    const name = names.allocate(slugifyIntent(this.firstEmittedRowText(b)));
    return this.intentBlock(b, name);
  }

  /**
   * Spec 3.2 derives the name from the first utterance - in the editor that
   * is the first row that actually emits a line (an empty first row is
   * skipped on emission, so it must not name the intent either).
   */
  firstEmittedRowText(b: Block): string {
    let row = b.getInputTargetBlock?.('UTTERANCES');
    while (row) {
      const text = lineText((row as NamedBlock).getFieldValue('UTTERANCE'));
      const slot = row.getInputTargetBlock?.('SLOT');
      const emits = text !== '' || !!slot;
      if (emits) {
        return text;
      }
      row = row.nextConnection?.targetBlock() ?? null;
    }
    return '';
  }

  /** Emit one intent section, e.g. "# hello\n+ hello\n- hello there\n". */
  intentBlock(block: Block, intentName: string): string {
    const rows: string[] = [];
    let row = block.getInputTargetBlock?.('UTTERANCES');
    while (row) {
      const text = noBraces(lineText((row as NamedBlock).getFieldValue('UTTERANCE')), 'text the user says');
      let line = text;
      for (const slotInput of ['SLOT', 'SLOT_2', 'SLOT_3']) {
        if (!row.getInput?.(slotInput)) {
          continue;
        }
        const slot = row.getInputTargetBlock?.(slotInput);
        if (slot) {
          const code = this.valueToCode(row, slotInput, ORDER_NONE);
          line = code ? `${line} ${code}`.trim() : line;
        }
      }
      if (line) {
        rows.push(`+ ${line}`);
      }
      row = row.nextConnection?.targetBlock() ?? null;
    }
    if (rows.length === 0) {
      throw new GenerationError(
        `A "When the user says" block is empty - every intent needs at least ` +
          `one "the user says" row (visual-editor spec 9.3).`,
      );
    }
    const lines: string[] = [`# ${intentName}`, ...rows];
    const doStack = block.getInputTargetBlock?.('DO');
    if (doStack) {
      // statementToCode walks the stack through forBlock + scrub_
      lines.push(this.statementToCode(block, 'DO').replace(/\n+$/, ''));
    }
    return lines.join('\n') + '\n';
  }

  /** Full document, byte-exact per spec section 4. */
  workspaceToEggscript(workspace: Blockly.Workspace): string {
    const names = new NamePool();
    const sections: string[] = [];
    const aboutCount = this.topBlocksSorted(workspace).filter(
      (b) => b.type === 'about_skill',
    ).length;
    if (aboutCount > 1) {
      throw new GenerationError(
        'Only one "About this skill" block per skill - remove the extra one.',
      );
    }
    for (const b of this.topBlocksSorted(workspace)) {
      if (b.type === 'layer_header') {
        const target = b.nextConnection?.targetBlock();
        if (!target || target.type !== 'when_utterance') {
          throw new GenerationError(
            '"Only available after" needs a "When the user says" block under it',
          );
        }
        const n = this.topics.allocate(b.getFieldValue('TOPIC'));
        sections.push(`@layer ${n}\n` + this.intentSection(target, names));
      } else if (b.type === 'when_utterance') {
        sections.push(this.intentSection(b, names));
      } else if (b.type !== 'about_skill') {
        // nothing silently disappears on a kid: a block outside a
        // "When the user says" container is refused, not ignored
        throw new GenerationError(
          'This block needs to go inside a "When the user says" block - ' +
            'it does nothing on its own.',
        );
      }
    }
    const intents = sections;

    const parts: string[] = [this.header()];
    const dir = this.directives(workspace);
    if (dir) {
      parts.push('\n', dir);
    }
    if (intents.length) {
      parts.push('\n', intents.join('\n'));
    }
    const doc = parts.join('');
    // formatter 6.1: no trailing whitespace, exactly one trailing newline
    const clean = doc
      .split('\n')
      .map((l) => l.replace(/\s+$/, ''))
      .join('\n');
    return clean.endsWith('\n') ? clean : clean + '\n';
  }
}

/** Field values: trim, and strip newlines so a kid cannot inject sigils. */
function lineText(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

/**
 * Free text (what the user says / what the bot says) must not contain curly
 * braces: braces are produced by slot blocks, and typing them would emit
 * slot syntax the blocks cannot show back (and the reference linter would
 * flag as an undeclared slot).
 */
function noBraces(value: string, what: string): string {
  if (value.includes('{') || value.includes('}')) {
    throw new GenerationError(
      `Curly braces are made by slot blocks - take the { } out of the ${what}.`,
    );
  }
  return value;
}

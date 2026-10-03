/**
 * Eggsy block definitions - visual-editor spec v0.1, section 3.
 * Categories 1-3 (About, When user..., Bot says) in this milestone.
 * Hues are fixed by spec section 2 so screenshots stay consistent.
 */
import * as Blockly from 'blockly';
import { translator, type Locale } from '../i18n';

// statement check types, used for the "you can't break it" connection rules
export const UTTERANCE_ROW = 'utterance_row';
export const ACTION = 'action';

interface BlockDef {
  type: string;
  colour: number;
  [key: string]: unknown;
}

export function buildBlockDefs(locale: Locale = 'en'): BlockDef[] {
  const t = translator(locale);
  return [
  {
    type: 'about_skill',
    message0: t('block.about'),
    args0: [
      { type: 'field_input', name: 'SKILL_NAME', text: '' },
      { type: 'field_input', name: 'AUTHOR', text: '' },
      { type: 'field_input', name: 'EMAIL', text: '' },
      { type: 'field_input', name: 'LICENSE', text: '' },
    ],
    colour: 290,
    tooltip: 'About this skill (metadata)',
  },
  {
    type: 'when_utterance',
    message0: t('block.when'),
    message1: '%1',
    args1: [{ type: 'input_statement', name: 'UTTERANCES', check: UTTERANCE_ROW }],
    message2: t('block.then'),
    message3: '%1',
    args3: [{ type: 'input_statement', name: 'DO', check: ACTION }],
    previousStatement: 'section',
    colour: 210,
    tooltip: 'What the user can say, and what the bot does then',
  },
  {
    type: 'utterance_row',
    message0: t('block.utterance_row'),
    args0: [{ type: 'field_input', name: 'UTTERANCE', text: 'hello' }],
    message1: '%1',
    args1: [{ type: 'input_value', name: 'SLOT', check: 'slot' }],
    mutator: 'multi_slot',
    colour: 210,
    previousStatement: UTTERANCE_ROW,
    nextStatement: UTTERANCE_ROW,
    tooltip: 'Something the user might say',
  },
  {
    type: 'bot_say',
    message0: t('block.bot_say'),
    args0: [
      { type: 'field_input', name: 'LINE', text: 'hello there' },
      { type: 'input_value', name: 'REF', check: null },
    ],
    colour: 60,
    previousStatement: ACTION,
    nextStatement: ACTION,
    tooltip: 'The bot says this. Two "Bot says" blocks in a row are alternatives.',
  },
  {
    type: 'slot_decl',
    message0: t('block.slot_decl'),
    args0: [
      { type: 'field_input', name: 'NAME', text: 'name' },
      {
        type: 'field_dropdown',
        name: 'TYPE',
        options: [
          [t('slot_type.text'), 'str'],
          [t('slot_type.number'), 'int'],
          [t('slot_type.decimal'), 'float'],
        ],
      },
      { type: 'field_checkbox', name: 'OPTIONAL', checked: false },
    ],
    colour: 330,
    output: 'slot',
    tooltip: 'A name the user fills in when they talk',
  },
  {
    type: 'random_number',
    message0: t('block.random_number'),
    args0: [
      { type: 'field_number', name: 'MIN', value: 1, min: 0 },
      { type: 'field_number', name: 'MAX', value: 10, min: 0 },
      { type: 'field_input', name: 'PREFIX', text: 'your number is' },
    ],
    colour: 60,
    previousStatement: ACTION,
    nextStatement: ACTION,
    tooltip: 'The bot picks a random number and says it',
  },
  {
    type: 'code_block',
    message0: t('block.code_block'),
    args0: [{ type: 'field_input', name: 'CODE', text: 'scope["result"] = 1 + 1' }],
    colour: 0,
    previousStatement: 'action',
    nextStatement: 'action',
    tooltip: 'Advanced: run one line of Python',
  },
  {
    type: 'layer_header',
    message0: t('block.layer_header'),
    args0: [{ type: 'field_input', name: 'TOPIC', text: 'my topic' }],
    colour: 160,
    nextStatement: 'section',
    tooltip: 'This part of the skill unlocks after a topic',
  },
  {
    type: 'enable_layer',
    message0: t('block.enable_layer'),
    args0: [{ type: 'field_input', name: 'TOPIC', text: 'my topic' }],
    colour: 160,
    previousStatement: 'action',
    nextStatement: 'action',
    tooltip: 'Unlock a topic',
  },
  {
    type: 'disable_layer',
    message0: t('block.disable_layer'),
    args0: [{ type: 'field_input', name: 'TOPIC', text: 'my topic' }],
    colour: 160,
    previousStatement: 'action',
    nextStatement: 'action',
    tooltip: 'Lock a topic again',
  },
  {
    type: 'bot_say_sequence',
    message0: t('block.bot_say_sequence'),
    args0: [
      { type: 'field_input', name: 'LINE', text: 'hello there' },
      { type: 'input_value', name: 'REF', check: null },
    ],
    colour: 60,
    previousStatement: ACTION,
    nextStatement: ACTION,
    tooltip: 'The bot says this, and any sequence blocks below it follow in order',
  },
  ];
}

/** Keeps a stored name even when the live options do not contain it yet:
 *  during serialization load the connections are not wired, so the live
 *  options are empty; rejecting the value there would erase the kid's work. */
class SlotRefDropdown extends Blockly.FieldDropdown {
  protected doClassValidation_(newValue?: string): string | null {
    return newValue ?? null;
  }
}

// spec 9.2/9.5: the slot reference dropdown only ever offers names declared
// by the enclosing intent's utterance rows - computed live when the menu opens
export function slotOptionsFor(block: Blockly.Block): string[][] {
  // the dropdown lives inside a slot_ref whose parent is the Bot-says
  // block that says the name (spec 9.2/9.5)
  const target = block.getParent?.() ?? block;
  const names = namesAvailableAt(target);
  if (names.length === 0) {
    const intent = findEnclosingIntent(block);
    if (!intent) {
      return [['(drop me inside a "Bot says" block)', '']];
    }
    return [['(declare a slot or run Python first)', '']];
  }
  return names.map((n) => [n, n]);
}

/** Walk parent connections up to the enclosing When-user-says container. */
export function findEnclosingIntent(block: Blockly.Block): Blockly.Block | null {
  let current: Blockly.Block | null = block;
  while (current) {
    if (current.type === 'when_utterance') {
      return current;
    }
    current = current.getParent?.() ?? null;
  }
  return null;
}

/** spec 9.5 / language.md 8.4: names written to scope in Code blocks. */
export const SCOPE_WRITE_RE = /scope\s*\[\s*["']([a-z_][a-z0-9_]*)["']\s*\]\s*=/;

/**
 * Slot names available at `target`'s position in the enclosing intent:
 * declared slots plus names written to scope by earlier Code blocks
 * (visual-editor spec 9.5 - "the name isn't available here").
 */
export function namesAvailableAt(target: Blockly.Block): string[] {
  const intent = findEnclosingIntent(target);
  if (!intent) {
    return [];
  }
  const names: string[] = [];
  let row = intent.getInputTargetBlock?.('UTTERANCES');
  while (row) {
    const slot = row.getInputTargetBlock?.('SLOT');
    if (slot) {
      const name = String(slot.getFieldValue('NAME') ?? '').trim().toLowerCase();
      if (name && !names.includes(name)) {
        names.push(name);
      }
    }
    row = row.nextConnection?.targetBlock() ?? null;
  }
  // walk the DO stack up to (but not past) the target block's container
  let action = intent.getInputTargetBlock?.('DO');
  while (action) {
    if (action === target) {
      break;
    }
    if (action.type === 'code_block') {
      const code = String(action.getFieldValue('CODE') ?? '');
      const m = code.match(SCOPE_WRITE_RE);
      if (m && !names.includes(m[1])) {
        names.push(m[1]);
      }
    }
    if (action.type === 'random_number' && !names.includes('eggsy_random')) {
      names.push('eggsy_random');
    }
    action = action.nextConnection?.targetBlock() ?? null;
  }
  return names;
}

/** Dynamic list rows: add/remove via the block's context menu (right-click),
 *  which is friendlier to kids than Blockly's mutator puzzle editor. The row
 *  count is saved as extraState so it round-trips through serialization
 *  (extraState is applied before inputs, which is what makes dynamic inputs
 *  loadable at all). */
interface ListHost extends Blockly.Block {
  rowCount: number;
  addRow(i: number): void;
  rebuildRows(count: number): void;
}

export const MAX_SLOTS_PER_ROW = 3;

function listBlockDef(
  label: string,
  colour: number,
  tooltip: string,
  maxRows: number,
  tr: (key: string) => string,
): Record<string, unknown> {
  const def: Record<string, unknown> = {
    init(this: ListHost): void {
      this.setColour(colour);
      this.setTooltip(tooltip);
      this.setPreviousStatement(true, ACTION);
      this.setNextStatement(true, ACTION);
      this.rowCount = 1;
      this.addRow(0);
    },
    addRow(this: ListHost, i: number): void {
      const input = this.appendValueInput(`ROW${i}_REF`).setCheck(null);
      if (i === 0) {
        input.appendField(label, 'HEAD');
      }
      input.appendField(new Blockly.FieldTextInput('hello there'), `ROW${i}_LINE`);
    },
    rebuildRows(this: ListHost, count: number): void {
      for (let i = this.rowCount - 1; i >= 0; i--) {
        this.removeInput(`ROW${i}_REF`);
      }
      this.rowCount = Math.max(1, count);
      for (let i = 0; i < this.rowCount; i++) {
        this.addRow(i);
      }
    },
    saveExtraState(this: ListHost): { rowCount: number } {
      return { rowCount: this.rowCount };
    },
    loadExtraState(this: ListHost, state: { rowCount?: number }): void {
      this.rebuildRows(state?.rowCount ?? 1);
    },
  };
  def['customContextMenu'] = function customContextMenu(
    this: ListHost,
    options: Array<{ text: string; enabled: boolean; callback?: () => void }>,
  ): void {
    const self = this;
    options.push({
      text: tr('menu.add_line'),
      enabled: self.rowCount < maxRows,
      callback: () => {
        self.addRow(self.rowCount);
        self.rowCount += 1;
      },
    });
    if (self.rowCount > 1) {
      options.push({
        text: tr('menu.remove_line'),
        enabled: true,
        callback: () => {
          self.rowCount -= 1;
          self.removeInput(`ROW${self.rowCount}_REF`);
        },
      });
    }
  };
  return def;
}

function registerMultiSlotMixin(locale: Locale): void {
  const tr = translator(locale);
  const names = ['SLOT', 'SLOT_2', 'SLOT_3'];
  Blockly.Extensions.registerMixin('multi_slot', {
    saveExtraState(this: ListHost): { slotCount: number } {
      return { slotCount: this.rowCount };
    },
    loadExtraState(this: ListHost, state: { slotCount?: number }): void {
      const target = Math.min(MAX_SLOTS_PER_ROW, Math.max(1, state?.slotCount ?? 1));
      for (const name of names) {
        if (this.getInput(name)) {
          this.removeInput(name);
        }
      }
      for (let i = 0; i < target; i++) {
        this.appendValueInput(names[i]).setCheck('slot');
      }
      this.rowCount = target;
    },
    customContextMenu(
      this: ListHost,
      options: Array<{ text: string; enabled: boolean; callback?: () => void }>,
    ): void {
      const self = this;
      options.push({
        text: tr('menu.add_slot'),
        enabled: self.rowCount < MAX_SLOTS_PER_ROW,
        callback: () => {
          self.appendValueInput(names[self.rowCount]).setCheck('slot');
          self.rowCount += 1;
        },
      });
      if (self.rowCount > 1) {
        options.push({
          text: tr('menu.remove_slot'),
          enabled: true,
          callback: () => {
            self.rowCount -= 1;
            self.removeInput(names[self.rowCount]);
          },
        });
      }
    },
  });
}

export function defineBlocks(locale: Locale = 'en'): void {
  const t = translator(locale);
  Blockly.common.defineBlocksWithJsonArray(buildBlockDefs(locale) as unknown[]);
  registerMultiSlotMixin(locale);
  (Blockly.Blocks as Record<string, unknown>)['bot_say_alternates'] = listBlockDef(
    t('block.bot_say_alternates').replace(' %1', ''),
    60,
    'The bot says one of these - a random pick each time',
    8,
    t,
  );
  (Blockly.Blocks as Record<string, unknown>)['bot_say_order'] = listBlockDef(
    t('block.bot_say_order').replace(' %1', ''),
    60,
    'The bot says all of these, one after another',
    8,
    t,
  );
  // slot_ref carries a live dropdown, so it is defined in JS, not JSON
  (Blockly.Blocks as Record<string, unknown>)['slot_ref'] = {
    init(this: Blockly.Block): void {
      this.appendDummyInput()
        .appendField(t('block.slot_ref_label'))
        .appendField(
          new SlotRefDropdown(
            ((): string[][] => slotOptionsFor(this)) as never,
          ) as unknown as Blockly.Field,
          'NAME',
        );
      this.setOutput(true, null);
      this.setColour(330);
      this.setTooltip('Say the name the user gave');
    },
  };
}

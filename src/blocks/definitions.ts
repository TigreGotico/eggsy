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
    args0: [
      { type: 'field_input', name: 'UTTERANCE', text: 'hello' },
      { type: 'input_value', name: 'SLOT', check: 'slot' },
    ],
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
    action = action.nextConnection?.targetBlock() ?? null;
  }
  return names;
}

export function defineBlocks(locale: Locale = 'en'): void {
  const t = translator(locale);
  Blockly.common.defineBlocksWithJsonArray(buildBlockDefs(locale) as unknown[]);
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

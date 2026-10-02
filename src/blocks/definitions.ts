/**
 * Eggsy block definitions - visual-editor spec v0.1, section 3.
 * Categories 1-3 (About, When user..., Bot says) in this milestone.
 * Hues are fixed by spec section 2 so screenshots stay consistent.
 */
import * as Blockly from 'blockly';

// statement check types, used for the "you can't break it" connection rules
export const UTTERANCE_ROW = 'utterance_row';
export const ACTION = 'action';

interface BlockDef {
  type: string;
  colour: number;
  [key: string]: unknown;
}

export const BLOCK_DEFS: BlockDef[] = [
  {
    type: 'about_skill',
    message0: 'About this skill: name %1 author %2 email %3 license %4',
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
    message0: 'When the user says:',
    message1: '%1',
    args1: [{ type: 'input_statement', name: 'UTTERANCES', check: UTTERANCE_ROW }],
    message2: 'then do',
    message3: '%1',
    args3: [{ type: 'input_statement', name: 'DO', check: ACTION }],
    colour: 210,
    tooltip: 'What the user can say, and what the bot does then',
  },
  {
    type: 'utterance_row',
    message0: '+ %1',
    args0: [{ type: 'field_input', name: 'UTTERANCE', text: 'hello' }],
    colour: 210,
    previousStatement: UTTERANCE_ROW,
    nextStatement: UTTERANCE_ROW,
    tooltip: 'Something the user might say',
  },
  {
    type: 'bot_say',
    message0: 'Bot says: %1',
    args0: [{ type: 'field_input', name: 'LINE', text: 'hello there' }],
    colour: 60,
    previousStatement: ACTION,
    nextStatement: ACTION,
    tooltip: 'The bot says this. Two "Bot says" blocks in a row are alternatives.',
  },
  {
    type: 'bot_say_sequence',
    message0: 'Bot says in order: %1',
    args0: [{ type: 'field_input', name: 'LINE', text: 'hello there' }],
    colour: 60,
    previousStatement: ACTION,
    nextStatement: ACTION,
    tooltip: 'The bot says this, and any sequence blocks below it follow in order',
  },
];

export function defineBlocks(): void {
  Blockly.common.defineBlocksWithJsonArray(BLOCK_DEFS as unknown[]);
}

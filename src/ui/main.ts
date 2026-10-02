/**
 * Eggsy UI shell (M1): workspace + toolbox + always-visible read-only
 * source pane (spec 1.5) + "Say hello" starter project (spec 10.1).
 */
import * as Blockly from 'blockly';
import { defineBlocks } from '../blocks/definitions';
import { EggscriptGenerator } from '../generator/eggscript';

defineBlocks();
const generator = new EggscriptGenerator();

const toolbox: Blockly.utils.toolbox.ToolboxDefinition = {
  kind: 'categoryToolbox',
  contents: [
    {
      kind: 'category',
      name: 'About',
      colour: '290',
      contents: [{ kind: 'block', type: 'about_skill' }],
    },
    {
      kind: 'category',
      name: 'When user\u2026',
      colour: '210',
      contents: [
        {
          kind: 'block',
          type: 'when_utterance',
          inputs: {
            UTTERANCES: { block: { type: 'utterance_row', fields: { UTTERANCE: 'hello' } } },
          },
        },
        { kind: 'block', type: 'utterance_row' },
      ],
    },
    {
      kind: 'category',
      name: 'Bot says',
      colour: '60',
      contents: [
        { kind: 'block', type: 'bot_say' },
        { kind: 'block', type: 'bot_say_sequence' },
      ],
    },
    {
      kind: 'category',
      name: 'Variables',
      colour: '330',
      contents: [{ kind: 'block', type: 'slot_decl' }],
    },
    {
      kind: 'category',
      name: 'Layers',
      colour: '160',
      contents: [
        { kind: 'block', type: 'layer_header' },
        { kind: 'block', type: 'enable_layer' },
        { kind: 'block', type: 'disable_layer' },
      ],
    },
  ],
};

const blocklyDiv = document.getElementById('blockly')!;
const workspace = Blockly.inject(blocklyDiv, { toolbox: toolbox as never });
const sourcePane = document.getElementById('source') as HTMLPreElement;

function render(): void {
  try {
    sourcePane.textContent = generator.workspaceToEggscript(workspace);
  } catch (err) {
    sourcePane.textContent = String(err);
  }
}
workspace.addChangeListener((): void => render());

/** Spec 10 starter project 1: "Say hello". */
const HELLO = {
  blocks: {
    blocks: [
      {
        type: 'about_skill',
        id: 'about',
        x: 20,
        y: 20,
        fields: { SKILL_NAME: 'say hello' },
      },
      {
        type: 'when_utterance',
        id: 'when-hello',
        x: 20,
        y: 140,
        inputs: {
          UTTERANCES: {
            block: { type: 'utterance_row', id: 'utt-hello', fields: { UTTERANCE: 'hello' } },
          },
          DO: { block: { type: 'bot_say', id: 'say-hello', fields: { LINE: 'hello there' } } },
        },
      },
    ],
  },
};

document.getElementById('btn-hello')?.addEventListener('click', () => {
  Blockly.serialization.workspaces.load(HELLO, workspace);
  render();
});
document.getElementById('btn-download')?.addEventListener('click', () => {
  const blob = new Blob([sourcePane.textContent ?? ''], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'skill.eggscript';
  a.click();
  URL.revokeObjectURL(a.href);
});

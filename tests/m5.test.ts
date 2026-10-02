/** M5: Code category (spec 3.6) + scope-aware availability (spec 9.5). */
import { describe, expect, it } from 'vitest';
import * as Blockly from 'blockly';
import { defineBlocks, slotOptionsFor } from '../src/blocks/definitions';
import { EggscriptGenerator, GenerationError } from '../src/generator/eggscript';

defineBlocks();

function ws(state: object): Blockly.Workspace {
  const w = new Blockly.Workspace();
  Blockly.serialization.workspaces.load(state as never, w);
  return w;
}

describe('M5 code blocks', () => {
  it('emits a fenced code line and lets later Bot-says use the scope write (9.5)', () => {
    const out = new EggscriptGenerator().workspaceToEggscript(ws({
      blocks: {
        blocks: [
          {
            type: 'when_utterance',
            id: 'w',
            x: 20,
            y: 20,
            inputs: {
              UTTERANCES: { block: { type: 'utterance_row', fields: { UTTERANCE: 'count to five' } } },
              DO: {
                block: {
                  type: 'code_block',
                  fields: { CODE: 'scope["result"] = 5' },
                  next: {
                    block: {
                      type: 'bot_say',
                      fields: { LINE: 'there are' },
                      inputs: { REF: { block: { type: 'slot_ref', fields: { NAME: 'result' } } } },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    }));
    expect(out).toContain('```\nscope["result"] = 5\n```\n');
    expect(out).toContain('- there are {result}\n');
  });

  it('refuses a scope name from a code block that comes later (9.5)', () => {
    const gen = new EggscriptGenerator();
    expect(() => gen.workspaceToEggscript(ws({
      blocks: {
        blocks: [
          {
            type: 'when_utterance',
            id: 'w',
            x: 20,
            y: 20,
            inputs: {
              UTTERANCES: { block: { type: 'utterance_row', fields: { UTTERANCE: 'count to five' } } },
              DO: {
                block: {
                  type: 'bot_say',
                  fields: { LINE: 'there are' },
                  inputs: { REF: { block: { type: 'slot_ref', fields: { NAME: 'result' } } } },
                  next: { block: { type: 'code_block', fields: { CODE: 'scope["result"] = 5' } } },
                },
              },
            },
          },
        ],
      },
    }))).toThrow(GenerationError);
  });

  it('the live dropdown offers declared slots and earlier scope writes', () => {
    const w = ws({
      blocks: {
        blocks: [
          {
            type: 'when_utterance',
            id: 'w',
            x: 20,
            y: 20,
            inputs: {
              UTTERANCES: {
                block: {
                  type: 'utterance_row',
                  fields: { UTTERANCE: 'hello my name is' },
                  inputs: { SLOT: { block: { type: 'slot_decl', fields: { NAME: 'name' } } } },
                },
              },
              DO: {
                block: {
                  type: 'code_block',
                  fields: { CODE: 'scope["result"] = 5' },
                  next: {
                    block: {
                      type: 'bot_say',
                      id: 'say',
                      fields: { LINE: 'there are' },
                      inputs: { REF: { block: { type: 'slot_ref', id: 'ref', fields: { NAME: 'result' } } } },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    });
    const ref = w.getBlockById('ref')!;
    const options = slotOptionsFor(ref);
    expect(options).toEqual([['name', 'name'], ['result', 'result']]);
  });
});

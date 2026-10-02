/** M2: Variables (slots) + Layers (topics) + authoring constraints (spec 9). */
import { describe, expect, it } from 'vitest';
import * as Blockly from 'blockly';
import { defineBlocks } from '../src/blocks/definitions';
import { EggscriptGenerator, GenerationError } from '../src/generator/eggscript';

defineBlocks();
const gen = () => new EggscriptGenerator();

function ws(state: object): Blockly.Workspace {
  const w = new Blockly.Workspace();
  Blockly.serialization.workspaces.load(state as never, w);
  return w;
}

const intent = (id: string, opts: {
  utterance?: string;
  slot?: { name: string; type?: string; optional?: boolean };
  actions?: object[];
  y?: number;
}) => ({
  type: 'when_utterance',
  id,
  x: 20,
  y: opts.y ?? 20,
  inputs: {
    UTTERANCES: {
      block: {
        type: 'utterance_row',
        fields: { UTTERANCE: opts.utterance ?? 'hello' },
        inputs: opts.slot
          ? {
              SLOT: {
                block: {
                  type: 'slot_decl',
                  fields: {
                    NAME: opts.slot.name,
                    TYPE: opts.slot.type ?? 'str',
                    ...(opts.slot.optional ? { OPTIONAL: true } : {}),
                  },
                },
              },
            }
          : undefined,
      },
    },
    DO: { block: (opts.actions ?? [{ type: 'bot_say', fields: { LINE: 'hi' } }])[0] },
  },
});

describe('M2 slots', () => {
  it('emits a text slot declaration', () => {
    const w = ws({ blocks: { blocks: [intent('i', { utterance: 'hello my name is', slot: { name: 'name' }, actions: [{ type: 'bot_say', fields: { LINE: 'nice to meet you' } }] })] } });
    const out = new EggscriptGenerator().workspaceToEggscript(w);
    expect(out).toContain('+ hello my name is {name}\n');
  });

  it('emits typed and optional slots (spec 3.4)', () => {
    const w = ws({
      blocks: {
        blocks: [
          intent('i1', { utterance: 'i am', slot: { name: 'age', type: 'int', optional: true }, actions: [{ type: 'bot_say', fields: { LINE: 'cool' } }] }),
          intent('i2', { utterance: 'it costs', slot: { name: 'price', type: 'float' }, actions: [{ type: 'bot_say', fields: { LINE: 'ok' } }], y: 300 }),
        ],
      },
    });
    const out = gen().workspaceToEggscript(w);
    expect(out).toContain('+ i am {age:int?}\n');
    expect(out).toContain('+ it costs {price:float}\n');
  });

  it('emits a slot reference in a Bot says line (spec 9.2)', () => {
    const w = ws({
      blocks: {
        blocks: [
          {
            type: 'when_utterance',
            id: 'i',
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
                  type: 'bot_say',
                  fields: { LINE: 'nice to meet you' },
                  inputs: { REF: { block: { type: 'slot_ref', fields: { NAME: 'name' } } } },
                },
              },
            },
          },
        ],
      },
    });
    const out = gen().workspaceToEggscript(w);
    expect(out).toContain('- nice to meet you {name}\n');
  });

  it('refuses a slot reference that is not declared in this intent (9.2)', () => {
    const w = ws({
      blocks: {
        blocks: [
          intent('i', {
            utterance: 'hi',
            actions: [{
              type: 'bot_say',
              fields: { LINE: 'hello' },
              inputs: { REF: { block: { type: 'slot_ref', fields: { NAME: 'stranger' } } } },
            }],
          }),
        ],
      },
    });
    expect(() => gen().workspaceToEggscript(w)).toThrow(GenerationError);
  });

  it('refuses invalid and reserved slot names (parse.py rules)', () => {
    const bad = ws({ blocks: { blocks: [intent('i', { utterance: 'hi', slot: { name: 'Bad Name!' }, actions: [{ type: 'bot_say', fields: { LINE: 'x' } }] })] } });
    expect(() => gen().workspaceToEggscript(bad)).toThrow(GenerationError);
    const reserved = ws({ blocks: { blocks: [intent('i', { utterance: 'hi', slot: { name: 'session' }, actions: [{ type: 'bot_say', fields: { LINE: 'x' } }] })] } });
    expect(() => gen().workspaceToEggscript(reserved)).toThrow(GenerationError);
  });
});

describe('M2 layers', () => {
  it('emits @layer before the intent and @enable/@disable inside it (spec 3.5)', () => {
    const w = ws({
      blocks: {
        blocks: [
          {
            type: 'layer_header',
            id: 'lh',
            x: 20,
            y: 20,
            fields: { TOPIC: 'animals' },
            next: {
              block: {
                type: 'when_utterance',
                id: 'i',
                inputs: {
                  UTTERANCES: { block: { type: 'utterance_row', fields: { UTTERANCE: 'tell me about dogs' } } },
                  DO: {
                    block: {
                      type: 'enable_layer',
                      fields: { TOPIC: 'animals' },
                      next: { block: { type: 'bot_say', fields: { LINE: 'woof' } } },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    });
    const out = gen().workspaceToEggscript(w);
    expect(out).toContain('@layer 1\n# tell_me_about\n');
    expect(out).toContain('@enable 1\n');
  });

  it('maps the same topic name to the same integer, new topics get the next one', () => {
    const w = ws({
      blocks: {
        blocks: [
          {
            type: 'layer_header',
            id: 'lh',
            x: 20,
            y: 20,
            fields: { TOPIC: 'animals' },
            next: {
              block: {
                type: 'when_utterance',
                id: 'i',
                inputs: {
                  UTTERANCES: { block: { type: 'utterance_row', fields: { UTTERANCE: 'about dogs' } } },
                  DO: { block: { type: 'bot_say', fields: { LINE: 'woof' } } },
                },
              },
            },
          },
          {
            type: 'when_utterance',
            id: 'i2',
            x: 20,
            y: 400,
            inputs: {
              UTTERANCES: { block: { type: 'utterance_row', fields: { UTTERANCE: 'about cats' } } },
              DO: {
                block: {
                  type: 'disable_layer',
                  fields: { TOPIC: 'animals' },
                  next: { block: { type: 'enable_layer', fields: { TOPIC: 'space' } } },
                },
              },
            },
          },
        ],
      },
    });
    const out = gen().workspaceToEggscript(w);
    expect(out).toContain('@layer 1\n');
    expect(out).toContain('@disable 1\n');
    expect(out).toContain('@enable 2\n');
  });

  it('refuses a layer header with no intent under it', () => {
    const w = ws({ blocks: { blocks: [{ type: 'layer_header', id: 'lh', x: 20, y: 20, fields: { TOPIC: 'x' } }] } });
    expect(() => gen().workspaceToEggscript(w)).toThrow(GenerationError);
  });
});

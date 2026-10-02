/** Spec 10: a conforming distribution ships at least these five starters,
 *  each openable in blocks, with a no-network guided walkthrough. */
import type { Locale } from '../i18n';

export interface TourStep {
  blockId: string;
  caption: Record<Locale, string>;
}

export interface Starter {
  id: string;
  title: Record<Locale, string>;
  state: object;
  tour: TourStep[];
}

const about = (name: string) => ({
  type: 'about_skill',
  id: 'about',
  x: 20,
  y: 20,
  fields: { SKILL_NAME: name },
});

const when = (id: string, y: number, opts: {
  utterance: string;
  slot?: { name: string; type?: string; optional?: boolean };
  actions?: unknown[];
  layer?: string;
}) => {
  const w: Record<string, unknown> = {
    type: 'when_utterance',
    id,
    x: 20,
    y,
    inputs: {
      UTTERANCES: {
        block: {
          type: 'utterance_row',
          id: `utt-${id}`,
          fields: { UTTERANCE: opts.utterance },
          ...(opts.slot
            ? {
                inputs: {
                  SLOT: {
                    block: {
                      type: 'slot_decl',
                      id: `slot-${id}`,
                      fields: {
                        NAME: opts.slot.name,
                        TYPE: opts.slot.type ?? 'str',
                        ...(opts.slot.optional ? { OPTIONAL: true } : {}),
                      },
                    },
                  },
                },
              }
            : {}),
        },
      },
      DO: { block: (opts.actions as unknown[])[0] },
    },
  };
  if (opts.layer) {
    return {
      type: 'layer_header',
      id: `layer-${id}`,
      x: 20,
      y,
      fields: { TOPIC: opts.layer },
      next: { block: w },
    };
  }
  return w;
};

const chain = (blocks: Array<Record<string, unknown>>) => {
  for (let i = blocks.length - 2; i >= 0; i--) {
    blocks[i].next = { block: blocks[i + 1] };
  }
  return blocks;
};

const say = (id: string, line: string, ref?: string) => ({
  type: 'bot_say',
  id,
  fields: { LINE: line },
  ...(ref ? { inputs: { REF: { block: { type: 'slot_ref', id: `ref-${id}`, fields: { NAME: ref } } } } } : {}),
});

export const STARTERS: Starter[] = [
  {
    id: 'say-hello',
    title: { en: 'Say hello', pt: 'Dizer ol\u00e1' },
    state: {
      blocks: {
        blocks: [
          about('say hello'),
          when('when-hello', 200, {
            utterance: 'hello',
            actions: [say('say-hello', 'hello there')],
          }),
        ],
      },
    },
    tour: [
      { blockId: 'about', caption: { en: 'This block tells everyone whose skill this is.', pt: 'Este bloco diz de quem \u00e9 esta skill.' } },
      { blockId: 'when-hello', caption: { en: 'When someone says "hello"...', pt: 'Quando algu\u00e9m diz "ol\u00e1"...' } },
      { blockId: 'utt-when-hello', caption: { en: '...the skill listens for this.', pt: '...a skill ouve isto.' } },
      { blockId: 'say-hello', caption: { en: '...the bot answers with this block. Try it on the right!', pt: '...o bot responde com este bloco. Experimenta \u00e0 direita!' } },
    ],
  },
  {
    id: 'echo-my-name',
    title: { en: 'Echo my name', pt: 'Repetir o meu nome' },
    state: {
      blocks: {
        blocks: [
          about('echo my name'),
          when('when-name', 200, {
            utterance: 'my name is',
            slot: { name: 'name' },
            actions: [say('say-name', 'nice to meet you', 'name')],
          }),
        ],
      },
    },
    tour: [
      { blockId: 'slot-when-name', caption: { en: 'This slot catches the name the kid types.', pt: 'Este slot apanha o nome que a crian\u00e7a disser.' } },
      { blockId: 'ref-say-name', caption: { en: 'And the bot says the name back.', pt: 'E o bot diz o nome de volta.' } },
    ],
  },
  {
    id: 'count-to-five',
    title: { en: 'Count to five', pt: 'Contar at\u00e9 cinco' },
    state: {
      blocks: {
        blocks: [
          about('count to five'),
          when('when-count', 200, {
            utterance: 'count to five',
            actions: chain([
              { type: 'bot_say_sequence', id: 'seq1', fields: { LINE: 'one' } },
              { type: 'bot_say_sequence', id: 'seq2', fields: { LINE: 'two' } },
              { type: 'bot_say_sequence', id: 'seq3', fields: { LINE: 'three' } },
              { type: 'bot_say_sequence', id: 'seq4', fields: { LINE: 'four' } },
              { type: 'bot_say_sequence', id: 'seq5', fields: { LINE: 'five' } },
            ]),
          }),
        ],
      },
    },
    tour: [
      { blockId: 'when-count', caption: { en: '"In order" blocks speak one after another.', pt: 'Os blocos "por ordem" falam um depois do outro.' } },
    ],
  },
  {
    id: 'about-animals',
    title: { en: 'Tell me about animals', pt: 'Fala-me de animais' },
    state: {
      blocks: {
        blocks: [
          about('tell me about animals'),
          when('when-dogs', 200, {
            utterance: 'tell me about dogs',
            actions: chain([
              say('say-woof', 'woof woof'),
              { type: 'enable_layer', id: 'en1', fields: { TOPIC: 'cats' } },
            ]),
          }),
          when('when-cats', 420, {
            utterance: 'tell me about cats',
            actions: [say('say-meow', 'meow')],
            layer: 'cats',
          }),
        ],
      },
    },
    tour: [
      { blockId: 'when-dogs', caption: { en: 'The first intent is always unlocked.', pt: 'A primeira parte est\u00e1 sempre desbloqueada.' } },
      { blockId: 'en1', caption: { en: 'Answering it unlocks a hidden topic...', pt: 'Responder desbloqueia um t\u00f3pico escondido...' } },
      { blockId: 'layer-when-cats', caption: { en: '...the cats question, locked behind it!', pt: '...a pergunta dos gatos, atr\u00e1s dele!' } },
    ],
  },
  {
    id: 'weather',
    title: { en: "What's the weather?", pt: 'Como est\u00e1 o tempo?' },
    state: {
      blocks: {
        blocks: [
          about('weather'),
          when('when-weather', 200, {
            utterance: 'what is the weather in',
            slot: { name: 'days', type: 'int', optional: true },
            actions: [say('say-weather', 'let me think', 'days')],
          }),
        ],
      },
    },
    tour: [
      { blockId: 'slot-when-weather', caption: { en: 'A "number" slot only catches numbers.', pt: 'Um slot "n\u00famero" s\u00f3 apanha n\u00fameros.' } },
    ],
  },
];

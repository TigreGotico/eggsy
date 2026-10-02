/** Spec 10: the five starters must open in blocks and generate valid,
 *  importable eggscript (round-trip byte-identical). */
import { describe, expect, it } from 'vitest';
import * as Blockly from 'blockly';
import { defineBlocks } from '../src/blocks/definitions';
import { EggscriptGenerator } from '../src/generator/eggscript';
import { eggscriptToState } from '../src/importer/eggscriptToBlocks';
import { STARTERS } from '../src/ui/starters';

defineBlocks();

describe('starter projects (spec 10)', () => {
  for (const starter of STARTERS) {
    it(`${starter.id} generates and round-trips`, () => {
      const g1 = new EggscriptGenerator();
      const w = new Blockly.Workspace();
      Blockly.serialization.workspaces.load(starter.state as never, w);
      const text = g1.workspaceToEggscript(w);

      // import -> regenerate must be byte-identical (spec 5)
      const g2 = new EggscriptGenerator();
      const state = eggscriptToState(text, g2);
      const w2 = new Blockly.Workspace();
      Blockly.serialization.workspaces.load(state as never, w2);
      expect(g2.workspaceToEggscript(w2)).toBe(text);
    });
  }
});

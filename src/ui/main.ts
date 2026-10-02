/**
 * Eggsy UI shell (M1): workspace + toolbox + always-visible read-only
 * source pane (spec 1.5) + "Say hello" starter project (spec 10.1).
 */
import * as Blockly from 'blockly';
import { defineBlocks } from '../blocks/definitions';
import { EggscriptGenerator } from '../generator/eggscript';
import { Simulator } from '../sim/simulator';
import { slugifyIntent } from '../generator/slug';
import { addExportGlue, exportSkill, exportChatbot } from '../export/exporter';

defineBlocks();
const generator = new EggscriptGenerator();

function buildToolbox(advanced: boolean): Blockly.utils.toolbox.ToolboxDefinition {
  const contents: Array<Record<string, unknown>> = [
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
  ];
  if (advanced) {
    // spec 3.6/7: the Code category is hidden until the kid opts in
    contents.push({
      kind: 'category',
      name: 'Code',
      colour: '0',
      contents: [{ kind: 'block', type: 'code_block' }],
    });
  }
  return { kind: "categoryToolbox", contents } as unknown as Blockly.utils.toolbox.ToolboxDefinition;
}

const blocklyDiv = document.getElementById('blockly')!;
const workspace = Blockly.inject(blocklyDiv, { toolbox: buildToolbox(false) as never });
const sourcePane = document.getElementById('source') as HTMLPreElement;

const simulator = new Simulator();
const simChat = document.getElementById('sim-chat') as HTMLDivElement;
const simStatus = document.getElementById('sim-status') as HTMLDivElement;
const simChips = document.getElementById('sim-chips') as HTMLDivElement;
const simInput = document.getElementById('sim-input') as HTMLInputElement;
let currentScript = '';
let simReady = false;
let lastLoad = 0;

// browser readers for the vendored runtime (scripts/vendor_*.sh)
const fetchText = (p: string) => fetch(`./eggscript/${p}`).then((r) => r.text());

function chatLine(text: string, cls: string): void {
  const div = document.createElement('div');
  div.className = cls;
  div.textContent = text;
  simChat.appendChild(div);
  simChat.scrollTop = simChat.scrollHeight;
}

function renderChips(): void {
  simChips.innerHTML = '';
  if (!simReady) {
    return;
  }
  for (const utterance of simulator.trySayings()) {
    const btn = document.createElement('button');
    btn.textContent = utterance;
    btn.addEventListener('click', () => {
      simInput.value = utterance;
      submitToSim();
    });
    simChips.appendChild(btn);
  }
}

/** spec 6.3: flash the matched intent's block for ~400ms */
function flashIntent(intentName: string | null): void {
  if (!intentName) {
    return;
  }
  for (const block of workspace.getAllBlocks(true)) {
    if (block.type !== 'when_utterance') {
      continue;
    }
    const first = block.getInputTargetBlock?.('UTTERANCES');
    const text = first?.getFieldValue?.('UTTERANCE') ?? '';
    if (slugifyIntent(String(text)) === intentName) {
      const svg = (block as unknown as { getSvgRoot?: () => SVGElement }).getSvgRoot?.();
      svg?.classList.add('eggsy-flash');
      setTimeout(() => svg?.classList.remove('eggsy-flash'), 400);
    }
  }
}

function submitToSim(): void {
  const utt = simInput.value.trim();
  if (!utt || !simReady) {
    return;
  }
  simInput.value = '';
  chatLine(utt, 'user');
  const reply = simulator.say(utt);
  if (reply.intentName === null) {
    chatLine("I didn't understand that yet - try one of these:", 'miss');
  } else {
    for (const line of reply.replies) {
      chatLine(line, 'bot');
    }
  }
  flashIntent(reply.intentName);
  renderChips();
}

document.getElementById('sim-form')?.addEventListener('submit', (e) => {
  e.preventDefault();
  submitToSim();
});

// restart-on-edit (spec 1.4/6): debounce, then reload the simulator script
function reloadSim(): void {
  const stamp = Date.now();
  lastLoad = stamp;
  if (!simReady) {
    return;
  }
  setTimeout(() => {
    if (lastLoad !== stamp) {
      return;
    }
    if (currentScript.trim() === '') {
      return;
    }
    try {
      simulator.load(currentScript);
      renderChips();
    } catch {
      /* the kid is mid-edit; keep the previous run */
    }
  }, 400);
}

function render(): void {
  try {
    currentScript = generator.workspaceToEggscript(workspace);
    sourcePane.textContent = currentScript;
  } catch (err) {
    sourcePane.textContent = String(err);
  }
  reloadSim();
}
workspace.addChangeListener((): void => render());

// boot the pyodide runtime once (it is heavy - keep it off the editor path)
simulator
  .ready(fetchText, fetchText)
  .then(() => {
    simReady = true;
    simStatus.textContent = 'the eggscript brain is running in your browser';
    if (currentScript.trim() !== '') {
      try {
        simulator.load(currentScript);
      } catch {
        /* mid-edit */
      }
      renderChips();
    }
  })
  .catch((err) => {
    simStatus.textContent = 'simulator could not start: ' + String(err);
  });

// exports (spec 11): the reference compilers run in the same pyodide runtime
const simPrivate = simulator as unknown as { pyodide?: unknown };
simulator
  .ready(fetchText, fetchText)
  .then(() => {
    addExportGlue(simPrivate.pyodide as never);
    document.getElementById('btn-export-skill')?.removeAttribute('disabled');
    document.getElementById('btn-export-chatbot')?.removeAttribute('disabled');
  })
  .catch(() => undefined);
document.getElementById('btn-export-skill')?.addEventListener('click', () => {
  if (simPrivate.pyodide && currentScript.trim() !== '') {
    try {
      exportSkill(simPrivate.pyodide as never, currentScript);
    } catch (err) {
      simStatus.textContent = 'export failed: ' + String(err);
    }
  }
});
document.getElementById('btn-export-chatbot')?.addEventListener('click', () => {
  if (simPrivate.pyodide && currentScript.trim() !== '') {
    try {
      exportChatbot(simPrivate.pyodide as never, currentScript);
    } catch (err) {
      simStatus.textContent = 'export failed: ' + String(err);
    }
  }
});

// spec 7: eggsy.advancedBlocks - reveals the Code category
document.getElementById('chk-advanced')?.addEventListener('change', (e) => {
  const checked = (e.target as HTMLInputElement).checked;
  (workspace as unknown as { updateToolbox(d: unknown): void }).updateToolbox(
    buildToolbox(checked),
  );
});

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

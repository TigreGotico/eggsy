/**
 * Eggsy UI shell - visual-editor spec v0.1:
 * workspace + toolbox + read-only source pane (1.5) + always-visible
 * simulator (6.1) + starters with guided walkthrough (10) + themes and
 * locales (7/12.3) + keyboard navigation toggle (12.1).
 */
import * as Blockly from 'blockly';
import { defineBlocks } from '../blocks/definitions';
import { EggscriptGenerator } from '../generator/eggscript';
import { Simulator } from '../sim/simulator';
import { slugifyIntent } from '../generator/slug';
import { addExportGlue, exportSkill, exportChatbot } from '../export/exporter';
import { translator, type Locale } from '../i18n';
import { THEMES, applyPageTheme, type ThemeName } from './themes';
import { STARTERS, type Starter } from './starters';

const locale = (localStorage.getItem('eggsy.lang.ui') as Locale) || 'en';
const t = translator(locale);
defineBlocks(locale);
const generator = new EggscriptGenerator();

function buildToolbox(advanced: boolean): Blockly.utils.toolbox.ToolboxDefinition {
  const contents: Array<Record<string, unknown>> = [
    {
      kind: 'category',
      name: t('cat.about'),
      colour: '290',
      contents: [{ kind: 'block', type: 'about_skill' }],
    },
    {
      kind: 'category',
      name: t('cat.when'),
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
      name: t('cat.bot'),
      colour: '60',
      contents: [
        { kind: 'block', type: 'bot_say' },
        { kind: 'block', type: 'bot_say_sequence' },
      ],
    },
    {
      kind: 'category',
      name: t('cat.variables'),
      colour: '330',
      contents: [{ kind: 'block', type: 'slot_decl' }],
    },
    {
      kind: 'category',
      name: t('cat.layers'),
      colour: '160',
      contents: [
        { kind: 'block', type: 'layer_header' },
        { kind: 'block', type: 'enable_layer' },
        { kind: 'block', type: 'disable_layer' },
      ],
    },
  ];
  if (advanced) {
    contents.push({
      kind: 'category',
      name: t('cat.code'),
      colour: '0',
      contents: [{ kind: 'block', type: 'code_block' }],
    });
  }
  return { kind: 'categoryToolbox', contents } as unknown as Blockly.utils.toolbox.ToolboxDefinition;
}

const blocklyDiv = document.getElementById('blockly')!;
const theme = (localStorage.getItem('eggsy.theme') as ThemeName) || 'bright';
const workspace = Blockly.inject(blocklyDiv, {
  toolbox: buildToolbox(false) as never,
  theme: THEMES[theme] ?? THEMES.bright,
});
applyPageTheme(theme);
const sourcePane = document.getElementById('source') as HTMLPreElement;

const simulator = new Simulator();
const simChat = document.getElementById('sim-chat') as HTMLDivElement;
const simStatus = document.getElementById('sim-status') as HTMLDivElement;
const simChips = document.getElementById('sim-chips') as HTMLDivElement;
const simInput = document.getElementById('sim-input') as HTMLInputElement;
let currentScript = '';
let simReady = false;
let lastLoad = 0;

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

function flashBlock(block: Blockly.Block): void {
  const svg = (block as unknown as { getSvgRoot?: () => SVGElement }).getSvgRoot?.();
  svg?.classList.add('eggsy-flash');
  setTimeout(() => svg?.classList.remove('eggsy-flash'), 400);
}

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
      flashBlock(block);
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
    chatLine(t('ui.miss'), 'miss');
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

// spec 10: starters + a no-network guided walkthrough
let currentStarter: Starter | null = null;
let tourStep = -1;
const tourBar = document.getElementById('tour-bar') as HTMLDivElement;

function loadStarter(starter: Starter): void {
  currentStarter = starter;
  tourStep = -1;
  workspace.clear();
  Blockly.serialization.workspaces.load(starter.state as never, workspace);
  render();
}

function nextTourStep(): void {
  if (!currentStarter) {
    return;
  }
  tourStep += 1;
  if (tourStep >= currentStarter.tour.length) {
    tourBar.style.display = 'none';
    tourStep = -1;
    return;
  }
  const step = currentStarter.tour[tourStep];
  tourBar.style.display = 'flex';
  tourBar.textContent = step.caption[locale] ?? step.caption.en;
  const block = workspace.getBlockById(step.blockId);
  if (block) {
    flashBlock(block);
    const svg = (block as unknown as { getSvgRoot?: () => SVGElement }).getSvgRoot?.();
    svg?.scrollIntoView?.({ block: 'center', inline: 'center' });
  }
}

const starterSelect = document.getElementById('starter-select') as HTMLSelectElement;
for (const starter of STARTERS) {
  const opt = document.createElement('option');
  opt.value = starter.id;
  opt.textContent = starter.title[locale] ?? starter.title.en;
  starterSelect.appendChild(opt);
}
starterSelect.addEventListener('change', () => {
  const starter = STARTERS.find((s) => s.id === starterSelect.value);
  if (starter) {
    loadStarter(starter);
  }
});
document.getElementById('btn-tour')?.addEventListener('click', () => {
  if (!currentStarter) {
    loadStarter(STARTERS[0]);
    starterSelect.value = STARTERS[0].id;
  }
  nextTourStep();
});
tourBar.addEventListener('click', () => nextTourStep());

// open the first starter right away so the canvas is never empty
loadStarter(STARTERS[0]);

// exports (spec 11)
const simPrivate = simulator as unknown as { pyodide?: unknown };
simulator
  .ready(fetchText, fetchText)
  .then(() => {
    simReady = true;
    simStatus.textContent = t('ui.sim_ready');
    if (currentScript.trim() !== '') {
      try {
        simulator.load(currentScript);
      } catch {
        /* mid-edit */
      }
      renderChips();
    }
    addExportGlue(simPrivate.pyodide as never);
    document.getElementById('btn-export-skill')?.removeAttribute('disabled');
    document.getElementById('btn-export-chatbot')?.removeAttribute('disabled');
  })
  .catch((err) => {
    simStatus.textContent = 'simulator could not start: ' + String(err);
  });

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

// download .eggscript (spec 11 graduate-to-text)
document.getElementById('btn-download')?.addEventListener('click', () => {
  const blob = new Blob([currentScript], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'skill.eggscript';
  a.click();
  URL.revokeObjectURL(a.href);
});

// spec 7 settings
document.getElementById('chk-advanced')?.addEventListener('change', (e) => {
  const checked = (e.target as HTMLInputElement).checked;
  (workspace as unknown as { updateToolbox(d: unknown): void }).updateToolbox(
    buildToolbox(checked),
  );
});
document.getElementById('chk-keyboard')?.addEventListener('change', (e) => {
  const checked = (e.target as HTMLInputElement).checked;
  (workspace as unknown as { keyboardAccessibilityMode: boolean }).keyboardAccessibilityMode =
    checked;
});
const themeSelect = document.getElementById('theme-select') as HTMLSelectElement;
themeSelect.value = theme;
themeSelect.addEventListener('change', () => {
  const name = themeSelect.value as ThemeName;
  localStorage.setItem('eggsy.theme', name);
  workspace.setTheme(THEMES[name] ?? THEMES.bright);
  applyPageTheme(name);
});

// localization of the static chrome (spec 12.3)
document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
  el.textContent = t(el.dataset.i18n ?? '');
});
(document.getElementById('sim-input') as HTMLInputElement).placeholder = t('ui.placeholder');
simStatus.textContent = t('ui.sim_loading');
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => undefined);
}

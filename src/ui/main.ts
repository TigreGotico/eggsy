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
import { downloadBase64 } from '../export/exporter';
import { translator, type Locale } from '../i18n';
import { THEMES, applyPageTheme, type ThemeName } from './themes';
import { STARTERS, type Starter } from './starters';
import { eggscriptToState, ImportError } from '../importer/eggscriptToBlocks';

const locale = (localStorage.getItem('eggsy.lang.ui') as Locale) || 'en';
const t = translator(locale);
document.documentElement.lang = locale;
defineBlocks(locale);
const generator = new EggscriptGenerator();
const AUTOSAVE_KEY = 'eggsy.current';
const LAYOUT_KEY = 'eggsy.layout';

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
        { kind: 'block', type: 'bot_say_alternates' },
        { kind: 'block', type: 'bot_say_order' },
        { kind: 'block', type: 'bot_say_sequence' },
        { kind: 'block', type: 'random_number' },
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

function chatLine(text: string, cls: string): void {
  const div = document.createElement('div');
  div.className = cls;
  div.textContent = text;
  simChat.appendChild(div);
  simChat.scrollTop = simChat.scrollHeight;
}

async function renderChips(): Promise<void> {
  simChips.innerHTML = '';
  if (!simReady) {
    return;
  }
  let sayings: string[] = [];
  try {
    sayings = await simulator.trySayings();
  } catch {
    return;
  }
  for (const utterance of sayings) {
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

async function submitToSim(): Promise<void> {
  const utt = simInput.value.trim();
  if (!utt || !simReady) {
    return;
  }
  simInput.value = '';
  chatLine(utt, 'user');
  try {
    const reply = await simulator.say(utt);
    if (reply.intentName === null) {
      chatLine(t('ui.miss'), 'miss');
    } else {
      for (const line of reply.replies) {
        chatLine(line, 'bot');
      }
    }
    flashIntent(reply.intentName);
  } catch {
    // the code timeout respawned the brain: tell the kid plainly
    chatLine(t('ui.sim_timeout'), 'miss');
  }
  renderChips();
}

document.getElementById('sim-form')?.addEventListener('submit', (e) => {
  e.preventDefault();
  void submitToSim();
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
    simulator
      .load(currentScript)
      .then(() => renderChips())
      .catch(() => {
        /* the kid is mid-edit; keep the previous run */
      });
  }, 400);
}

function render(): void {
  try {
    currentScript = generator.workspaceToEggscript(workspace);
    sourcePane.textContent = currentScript;
  } catch (err) {
    sourcePane.textContent = String(err);
  }
  autosave();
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
    notice(t('ui.tour') + ': pick a starter project first');
    return;
  }
  nextTourStep();
});
tourBar.addEventListener('click', () => nextTourStep());

const noticeBar = document.getElementById('notice-bar') as HTMLDivElement;

function notice(text: string): void {
  noticeBar.style.display = 'block';
  noticeBar.textContent = text;
  clearTimeout((noticeBar as unknown as { _timer?: ReturnType<typeof setTimeout> })._timer);
  (noticeBar as unknown as { _timer?: ReturnType<typeof setTimeout> })._timer = setTimeout(
    () => {
      noticeBar.style.display = 'none';
    },
    8000,
  );
}

function myProjectOption(): HTMLOptionElement {
  let opt = starterSelect.namedItem?.('my-project') as HTMLOptionElement | null;
  if (!opt) {
    opt = document.createElement('option');
    opt.id = 'my-project';
    opt.value = 'my-project';
    opt.textContent = t('ui.my_project');
    starterSelect.appendChild(opt);
  }
  return opt;
}

function loadScript(text: string): boolean {
  // the .eggscript text IS the save format (spec 8.1): import it back to blocks
  try {
    const state = eggscriptToState(text, generator);
    currentStarter = null;
    workspace.clear();
    Blockly.serialization.workspaces.load(state as never, workspace);
    starterSelect.value = myProjectOption().value;
    render();
    return true;
  } catch (err) {
    if (err instanceof ImportError) {
      notice(t('ui.notice_import_failed') + ' ' + err.message);
    }
    return false;
  }
}


// debounced autosave: the .eggscript text (spec 8.1) plus a UX-only
// sidecar with block positions and zoom (spec 8.2)
let autosaveTimer: ReturnType<typeof setTimeout> | undefined;
function autosave(): void {
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => {
    if (currentScript.trim() !== '') {
      localStorage.setItem(AUTOSAVE_KEY, currentScript);
      try {
        const layout = Blockly.serialization.workspaces.save(workspace);
        const zoom = (workspace as unknown as { zoomManager?: { scale: number } }).zoomManager
          ?.scale;
        localStorage.setItem(
          LAYOUT_KEY,
          JSON.stringify({ layout, zoom: zoom ?? 1 }),
        );
      } catch {
        /* layout is best-effort (spec 8.2) */
      }
    }
  }, 800);
}

function restoreLayout(): boolean {
  try {
    const raw = localStorage.getItem(LAYOUT_KEY);
    if (!raw) {
      return false;
    }
    const { layout, zoom } = JSON.parse(raw) as {
      layout: object;
      zoom: number;
    };
    workspace.clear();
    Blockly.serialization.workspaces.load(layout as never, workspace);
    (workspace as unknown as { zoomManager?: { zoomTo: (z: number) => void } }).zoomManager?.zoomTo?.(
      zoom,
    );
    return true;
  } catch {
    return false;
  }
}

// spec 5: open an existing .eggscript
const fileInput = document.getElementById('file-input') as HTMLInputElement;
document.getElementById('btn-open')?.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  if (!file) {
    return;
  }
  const text = await file.text();
  if (loadScript(text)) {
    localStorage.setItem(AUTOSAVE_KEY, text);
    notice(t('ui.notice_saved'));
  }
  fileInput.value = '';
});

// a friendly blank project
document.getElementById('btn-new')?.addEventListener('click', () => {
  localStorage.removeItem(AUTOSAVE_KEY);
  starterSelect.value = STARTERS[0].id;
  loadStarter(STARTERS[0]);
});

// spec 12.3: language switcher (block labels are baked at boot)
const localeSelect = document.getElementById('locale-select') as HTMLSelectElement;
localeSelect.value = locale;
localeSelect.addEventListener('change', () => {
  localStorage.setItem('eggsy.lang.ui', localeSelect.value);
  location.reload();
});

// the brain boots in a worker (spec 7: runaway code cannot freeze the page)
simulator
  .ready()
  .then(async () => {
    simReady = true;
    simStatus.textContent = t('ui.sim_ready');
    if (currentScript.trim() !== '') {
      await simulator.load(currentScript).catch(() => undefined);
      renderChips();
    }
    document.getElementById('btn-export-skill')?.removeAttribute('disabled');
    document.getElementById('btn-export-chatbot')?.removeAttribute('disabled');
  })
  .catch((err) => {
    simStatus.textContent = 'simulator could not start: ' + String(err);
  });

// exports (spec 11) run the reference compilers inside the worker
document.getElementById('btn-export-skill')?.addEventListener('click', () => {
  if (simReady && currentScript.trim() !== '') {
    simulator
      .export('skill', currentScript)
      .then((b64) => downloadBase64('skill-ovos-skill.zip', b64))
      .catch((err) => {
        simStatus.textContent = 'export failed: ' + String(err);
      });
  }
});
document.getElementById('btn-export-chatbot')?.addEventListener('click', () => {
  if (simReady && currentScript.trim() !== '') {
    simulator
      .export('chatbot', currentScript)
      .then((b64) => downloadBase64('skill-chatbot.zip', b64))
      .catch((err) => {
        simStatus.textContent = 'export failed: ' + String(err);
      });
  }
});

// spec 12.4: read-aloud - hovering a block speaks its label
document.getElementById('chk-readaloud')?.addEventListener('change', (e) => {
  readAloud = (e.target as HTMLInputElement).checked;
});
let readAloud = false;
document.getElementById('blockly')?.addEventListener('mouseover', (e) => {
  if (!readAloud || !window.speechSynthesis) {
    return;
  }
  const target = e.target as SVGElement;
  const block = workspace
    .getAllBlocks(true)
    .find(
      (b) =>
        (b as unknown as { pathObject?: { svgPath?: SVGElement } }).pathObject
          ?.svgPath === target,
    );
  if (block) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(String(block.toString()));
    utterance.lang = locale === 'pt' ? 'pt-PT' : 'en-US';
    window.speechSynthesis.speak(utterance);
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

// boot last: every module-scope binding above must be initialized before
// the restore code runs (it calls render() -> autosave() immediately)
const saved = localStorage.getItem(AUTOSAVE_KEY);
if (!saved || (!restoreLayout() && !loadScript(saved))) {
  loadStarter(STARTERS[0]);
}

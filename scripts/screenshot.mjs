/**
 * Regenerate docs/screenshots from the built app (dist/).
 * Usage: npm run build && npx vite preview & node scripts/screenshot.mjs
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const URL = process.env.EGGSY_URL ?? 'http://localhost:4173/';
const OUT = 'docs/screenshots';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
  headless: true,
});
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
});

async function boot(setup) {
  await page.goto(URL);
  if (setup) {
    await setup();
    await page.reload();
  }
  // wait for the pyodide brain inside the worker
  await page.waitForFunction(
    () => {
      const el = document.getElementById('sim-status');
      return !!el && /browser|navegador/i.test(el.textContent ?? '');
    },
    { timeout: 60_000 },
  );
  await page.waitForTimeout(500);
}

async function talk(utt) {
  await page.fill('#sim-input', utt);
  await page.press('#sim-input', 'Enter');
  await page.waitForFunction(
    (u) => [...document.querySelectorAll('#sim-chat .bot, #sim-chat .miss')].length > 0,
    utt,
    { timeout: 15_000 },
  );
  await page.waitForTimeout(300);
}

// 1. hero: bright theme, Say hello, a live exchange
await boot();
await talk('hello');
await page.screenshot({ path: `${OUT}/hero.png` });
console.log('hero.png');

// 2. layers: the animals starter mid-story (dogs answered, cats unlocked)
await page.selectOption('#starter-select', 'about-animals');
await page.waitForTimeout(600);
await talk('tell me about dogs');
await page.screenshot({ path: `${OUT}/layers.png` });
console.log('layers.png');

// 3. slots: echo my name with a spoken reply using the slot
await page.selectOption('#starter-select', 'echo-my-name');
await page.waitForTimeout(600);
await talk('my name is Mia');
await page.screenshot({ path: `${OUT}/slots.png` });
console.log('slots.png');

// 4. dark theme
await boot(async () => {
  await page.evaluate(() => localStorage.setItem('eggsy.theme', 'dark'));
});
await page.screenshot({ path: `${OUT}/dark.png` });
console.log('dark.png');

// 5. Portuguese locale
await boot(async () => {
  await page.evaluate(() => localStorage.setItem('eggsy.lang.ui', 'pt'));
});
await page.screenshot({ path: `${OUT}/portugues.png` });
console.log('portugues.png');

await browser.close();

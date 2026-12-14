/**
 * Prueba de punta a punta de los casos exprés y de lo que los rodea: el camino de quien llega de nuevas
 * (sin ventanas antes de jugar, tutorial, primer exprés), la colección entera resuelta como una persona,
 * el exprés del día con su racha, el rango y los objetivos de la portada.
 *   npx tsx scripts/e2e-expres.ts [url] [--mobile] [--rapido]
 */
import { chromium, type Page } from 'playwright-core';
import { readFileSync } from 'node:fs';
import { compilePuzzle } from '../src/engine/puzzle';
import { displayName } from '../src/engine/text';
import { expresInput, type ExpresEntry } from '../src/engine/variant';
import type { Puzzle, PuzzleInput } from '../src/engine/types';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'http://127.0.0.1:5180/';
const mobile = process.argv.includes('--mobile');
const quick = process.argv.includes('--rapido');

let failures = 0;
function check(cond: unknown, msg: string) {
  if (cond) console.log(`✔ ${msg}`);
  else { failures++; console.log(`✘ ${msg}`); }
}

async function toPuzzle(e: ExpresEntry): Promise<Puzzle> {
  const input = (await import(`../src/data/puzzles/${e.base}.ts`)).default as PuzzleInput;
  return compilePuzzle(expresInput(input, e));
}

/** Coloca a todos, acusa y espera el final. */
async function solve(page: Page, p: Puzzle) {
  const start = page.locator('.dossier__actions .btn--primary');
  await start.waitFor({ timeout: 8000 });
  await start.click();
  for (const [k, ch] of p.cast.entries()) {
    if (mobile) await page.locator('.strip .chip').nth(k).click();
    else await page.locator('.suspects .suspect').nth(k).locator('.suspect__photo').click();
    await page.locator('.board__grid [role="gridcell"]').nth(p.solution[ch.id]).click();
  }
  await page.locator('.tool--accuse:visible').first().click();
  const murderer = p.cast.find((c) => c.id === p.murderer)!;
  await page.locator('.accuse .polaroid--btn', { hasText: displayName(murderer) }).click();
  await page.locator('.result__title').waitFor({ timeout: 15000 });
  const title = await page.locator('.result__title').innerText();
  if (!title.toLowerCase().includes(displayName(murderer).toLowerCase())) throw new Error(`final inesperado: ${title}`);
}

const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

async function main() {
  const collection: ExpresEntry[] = JSON.parse(readFileSync(new URL('../src/data/expres/casos.json', import.meta.url), 'utf8'));
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext(mobile
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
  // La bienvenida de la cuenta sale también en las pruebas, para comprobar cuándo aparece.
  await ctx.addInitScript(() => localStorage.setItem('churri-doku:welcome-test', 'true'));

  // ---- 1. Quien llega de nuevas: sin ventanas, un botón claro y el tutorial.
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  check(!(await page.locator('.account--welcome').count()), 'primera visita: no se pide cuenta antes de jugar');
  const cta = page.locator('.hero__cta .btn--primary');
  check(/primer caso/i.test(await cta.innerText()), `primera visita: el botón principal invita a jugar («${(await cta.innerText()).trim()}»)`);
  await cta.click();
  await page.waitForTimeout(400);
  check(page.url().endsWith('#/tutorial'), 'el botón principal lleva al tutorial guiado');
  check((await page.locator('.xcard').count()) === 0, 'el tutorial se juega sin la portada debajo');

  // ---- 2. La página de exprés y la portada los enseñan.
  await page.goto(`${base}#/expres`, { waitUntil: 'networkidle' });
  await page.locator('.expres-page .xcard').first().waitFor({ timeout: 10000 });
  check((await page.locator('.expres-page .xcard').count()) === collection.length, `la página de exprés enseña los ${collection.length} de la colección`);
  await page.locator('.expres-today').waitFor({ timeout: 8000 });
  check(/Exprés del día/.test(await page.locator('.expres-today').innerText()), 'la página de exprés enseña el del día');
  await page.goto(base, { waitUntil: 'networkidle' });
  check((await page.locator('.expres-strip .xcard').count()) === 6, 'la portada enseña seis exprés');
  check((await page.locator('.today .expres-today').count()) === 1 && (await page.locator('.today .daily-card').count()) === 1, 'la portada tiene «Hoy» con el exprés y el caso del día');

  // ---- 3. La colección, resuelta de principio a fin.
  const list = quick ? [...collection.slice(0, 3), collection[22], collection[44], collection[collection.length - 1]] : collection;
  let ok = 0;
  for (const e of list) {
    const p = await toPuzzle(e);
    const num = String(e.n).padStart(2, '0');
    try {
      await page.goto(`${base}#/expres/${num}`, { waitUntil: 'networkidle' });
      await solve(page, p);
      if (!(await page.locator('.xp-gain').count())) throw new Error('el final no enseña los puntos');
      const primary = (await page.locator('.result__actions .btn--primary').innerText()).trim();
      const want = e.n < collection.length ? 'Siguiente exprés' : 'A por la Temporada 1';
      if (!primary.startsWith(want)) throw new Error(`botón principal «${primary}», esperaba «${want}»`);
      if (e.n === 1) {
        // «Siguiente exprés» encadena con el siguiente de la colección.
        await page.locator('.result__actions .btn--primary').click();
        await page.waitForTimeout(400);
        if (!page.url().endsWith('#/expres/02')) throw new Error(`«Siguiente exprés» lleva a ${page.url()}`);
      }
      ok++;
    } catch (err) {
      console.log(`✘ exprés ${num} ${e.base}: ${(err as Error).message.split('\n')[0]}`);
      await page.screenshot({ path: `${process.env.TMPDIR ?? '/tmp'}/e2e-expres-${num}.png` });
    }
  }
  check(ok === list.length, `${ok}/${list.length} casos exprés resueltos de principio a fin${mobile ? ' (móvil)' : ''}`);

  // ---- 4. El exprés del día: se resuelve, cuenta para la racha y ofrece el caso del día.
  const today = todayIso();
  const month = await (await fetch(`${base}expres/${today.slice(0, 7)}.json`)).json() as Record<string, ExpresEntry>;
  const entry = month[today];
  check(!!entry, `hay exprés del día para hoy (${today})`);
  if (entry) {
    const p = await toPuzzle(entry);
    await page.goto(`${base}#/expres/hoy`, { waitUntil: 'networkidle' });
    try {
      await solve(page, p);
      check(/racha/i.test(await page.locator('.streak-line').innerText()), 'el exprés del día empieza la racha');
      check(/caso del día/i.test(await page.locator('.result__actions .btn--primary').innerText()), 'tras el exprés del día se ofrece el caso del día');
    } catch (err) {
      check(false, `exprés del día: ${(err as Error).message.split('\n')[0]}`);
    }
    // De vuelta en la portada, con casos resueltos, se ofrece la cuenta (una vez): se rechaza y se sigue.
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.locator('.account--welcome').waitFor({ timeout: 6000 }).catch(() => undefined);
    check((await page.locator('.account--welcome').count()) === 1, 'con casos resueltos, se ofrece crear la cuenta para guardarlos');
    await page.locator('button', { hasText: 'Ahora no' }).click().catch(() => undefined);
    const streak = await page.locator('.today__streak').innerText();
    check(/1\s*día de racha/.test(streak.replace(/\n/g, ' ')), `la portada enseña la racha («${streak.replace(/\s+/g, ' ').trim()}»)`);
    check(/Resuelto/.test(await page.locator('.today .expres-today').innerText()), 'la portada marca el exprés de hoy como resuelto');
  }

  // ---- 5. Rango y objetivos: con casos resueltos ya hay rango y siguientes pasos.
  const rank = await page.locator('.hero .rank-strip').innerText().catch(() => '');
  check(/puntos/.test(rank) && !/Aspirante/.test(rank), `la portada enseña el rango («${rank.split('\n')[0]}»)`);
  check((await page.locator('.goals .goal').count()) >= 2, 'la portada propone objetivos cercanos');
  await page.goto(`${base}#/logros`, { waitUntil: 'networkidle' });
  await page.locator('.ladder__step').first().waitFor({ timeout: 10000 });
  check((await page.locator('.ladder__step.is-now').count()) === 1, 'la página de logros enseña el escalafón con el rango actual');
  const badges = await page.locator('.badge.is-on').allInnerTexts();
  check(badges.some((b) => /Café exprés/.test(b)), 'se ha conseguido el logro «Café exprés»');
  if (!quick) check(badges.some((b) => /Tren exprés/.test(b)), 'se ha conseguido el logro de la colección completa');

  await browser.close();
  if (errors.length) console.log(`\nErrores en la página:\n${[...new Set(errors)].join('\n')}`);
  console.log(failures || errors.length ? `\n${failures} fallos` : '\nCasos exprés: todo correcto');
  process.exit(failures || errors.length ? 1 : 0);
}

main();

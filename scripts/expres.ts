/**
 * Casos exprés: partidas cortas en una ventana de un plano (5×5, 6×6 o 7×7) con parte del reparto.
 * Sin suposiciones y con pistas sencillas: son la rampa de entrada antes de la Temporada 1.
 *
 *   npx tsx scripts/expres.ts try <id> <lado> [n]        → prueba ventanas y pistas de un caso
 *   npx tsx scripts/expres.ts gen                         → la colección (src/data/expres/casos.json)
 *   npx tsx scripts/expres.ts daily --from 2026-11-16 --days 400 [--shard k/n] → los del día (.gen/expres/<fecha>.json)
 *   npx tsx scripts/expres.ts merge                       → public/expres/<AAAA-MM>.json + index.json
 *   npx tsx scripts/expres.ts check                       → vuelve a validar la colección y los del día
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { compilePuzzle } from '../src/engine/puzzle';
import { solve } from '../src/engine/solver';
import { solveLogically } from '../src/engine/logic';
import { clueText } from '../src/engine/text';
import { expresBoard, expresInput, mirrorInput, type ExpresEntry } from '../src/engine/variant';
import type { Puzzle, PuzzleInput } from '../src/engine/types';
import { EXPRES_PROFILE, expresTier, type ExpresSize } from '../src/engine/difficulty';
import { generate, makeRng, randomSolution } from './genlib';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const COLLECTION = `${ROOT}src/data/expres/casos.json`;
const GEN_DIR = `${ROOT}.gen/expres`;
const OUT_DIR = `${ROOT}public/expres`;

/** Orden de la colección: de los planos más pequeños a los mayores, con las series más conocidas delante. */
const ORDER_5 = ['simpson', 'shrek', 'friends', 'toystory', 'potter', 'marvel', 'tronos', 'reyleon', 'pokemon', 'office', 'gru', 'bigbang', 'piratas', 'dragonball', 'batman', 'serrano', 'monstruos', 'aquinohay', 'jurassic', 'zootropolis', 'ratatouille', 'titanic'];
const ORDER_6 = ['anillos', 'simpson2', 'shrek2', 'toystory2', 'friends2', 'vikingos', 'breaking', 'miercoles', 'regreso', 'peaky', 'indiana', 'prada', 'cobrakai', 'surf', 'hambre', 'titanes', 'bridgerton', 'punales', 'office2', 'piratas2', 'jurassicw', 'orgullo'];
const ORDER_7 = ['potter2', 'marvel2', 'tronos2', 'dragon', 'hobbit', 'batman2', 'dragonball2', 'breaking2', 'miercoles2', 'vikingos2', 'peaky2', 'killbill', 'theboys', 'oceans', 'titanes2', 'arcane', 'pulp', 'whitelotus', 'odisea', 'edaddorada'];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

async function loadInputs(): Promise<Map<string, PuzzleInput>> {
  const dir = `${ROOT}src/data/puzzles`;
  const out = new Map<string, PuzzleInput>();
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.ts') && f !== 'index.ts')) {
    const inp = (await import(`${dir}/${f}`)).default as PuzzleInput;
    out.set(inp.id, inp);
  }
  return out;
}

// ------------------------------------------------------------- ventanas

interface Window { r0: number; c0: number; size: number; mirror: boolean; score: number; note: string }

/** El reparto de un exprés de la colección: la víctima y los primeros del reparto (los protagonistas). */
function mainCast(base: PuzzleInput, n: number): string[] {
  const victim = base.cast.find((c) => c.victim)!.id;
  return [...base.cast.filter((c) => !c.victim).slice(0, n - 1).map((c) => c.id), victim];
}

/** Puntúa una ventana del plano: zonas enteras y variadas, muebles distintos y sitio para todos. null = no vale. */
function rateWindow(base: PuzzleInput, r0: number, c0: number, size: ExpresSize, mirror: boolean, strict = true): Window | null {
  let p: Puzzle;
  const board = expresBoard(base, { n: 0, mirror, r0, c0, size, cast: mainCast(base, size) });
  try {
    p = compilePuzzle(board, { draft: true });
  } catch {
    return null; // alguna zona queda partida en dos
  }
  const full = compilePuzzle({ ...(mirror ? mirrorInput(base) : base), solution: undefined as never, clues: undefined, rules: undefined }, { draft: true });
  const areaFull = (key: string) => full.cells.filter((c) => full.rooms[c.room].key === key).length;
  const rooms = p.rooms.map((room) => {
    const cells = p.cells.filter((c) => c.room === room.id);
    const rs = cells.map((c) => c.r), cs = cells.map((c) => c.c);
    const thin = Math.min(Math.max(...rs) - Math.min(...rs), Math.max(...cs) - Math.min(...cs)) === 0;
    return { key: room.key, name: room.name, area: cells.length, thin, free: cells.filter((c) => c.occupiable).length, whole: cells.length / areaFull(room.key) };
  });
  if (rooms.length < 3 || rooms.length > size + (strict ? 0 : 1)) return null;
  // Las zonas de una o dos casillas quedan como astillas con el rótulo ilegible.
  if (rooms.some((r) => r.area < (strict ? 3 : 2) || r.free < 1)) return null;
  const roomy = rooms.filter((r) => r.free >= 2).length;
  if (roomy < 3) return null;
  const free = p.cells.filter((c) => c.occupiable).length / p.cells.length;
  if (free < 0.45 || free > 0.86) return null;
  const kinds = new Set<string>();
  let named = 0;
  for (const c of p.cells) {
    for (const k of [c.obj, c.floor]) {
      if (!k || kinds.has(k)) continue;
      kinds.add(k);
      if (p.objects[k].unique) named++;
    }
  }
  if (kinds.size < 3) return null;
  // ¿Cabe todo el mundo, con la víctima a solas con una persona?
  if (!randomSolution(p, board, makeRng(hash(`${base.id}-${r0}-${c0}-${size}`)))) return null;
  const small = rooms.filter((r) => r.area <= 3).length;
  // Un rótulo largo en una zona estrecha o pequeña se queda diminuto.
  const cramped = rooms.filter((r) => r.name.length > 10 && (r.thin || r.area <= 4)).length;
  const whole = rooms.reduce((a, r) => a + r.whole, 0) / rooms.length;
  const target = size - 1;
  const score = whole * 4 + Math.min(kinds.size, 8) * 0.5 + named * 0.8 - small * 1.2 - cramped * 1.5 - Math.abs(rooms.length - target) * 0.7 + roomy * 0.3;
  return { r0, c0, size, mirror, score, note: `${rooms.length} zonas (${rooms.map((r) => `${r.key}${r.area}`).join(' ')}), ${kinds.size} objetos, ${named} propios, libre ${(free * 100).toFixed(0)} %` };
}

function windows(base: PuzzleInput, size: ExpresSize, mirror = false): Window[] {
  for (const strict of [true, false]) {
    const out: Window[] = [];
    for (let r0 = 0; r0 + size <= base.size; r0++) {
      for (let c0 = 0; c0 + size <= base.size; c0++) {
        const w = rateWindow(base, r0, c0, size, mirror, strict);
        if (w) out.push(w);
      }
    }
    // Si ningún recorte cumple lo estricto, valen los que tienen alguna zona pequeña.
    if (out.length) return out.sort((a, b) => b.score - a.score);
  }
  return [];
}

// ------------------------------------------------------------- pistas

/** Comprueba un exprés: la lógica lo resuelve sin suponer, la dificultad está en su banda y la solución es única. */
function validate(base: PuzzleInput, e: ExpresEntry): string | null {
  try {
    const p = compilePuzzle(expresInput(base, e));
    const prof = EXPRES_PROFILE[e.size as ExpresSize];
    if (!prof) return `lado ${e.size}`;
    const L = solveLogically(p, { allowTrial: false });
    if (!L.solved || !L.sound) return 'la lógica no lo resuelve sin suponer';
    if (L.maxLevel > prof.maxLevel) return `técnica de nivel ${L.maxLevel}`;
    const sc = L.score / p.cast.length;
    if (sc < prof.band[0] || sc > prof.band[1]) return `puntuación ${sc.toFixed(2)} fuera de la banda ${prof.band.join('–')}`;
    const r = solve(p, 2, undefined, 20_000_000);
    if (r.aborted || r.count !== 1) return `soluciones: ${r.count}${r.aborted ? ' (abortado)' : ''}`;
    if (p.cast.some((ch) => !ch.victim && !ch.clues.length)) return 'alguien sin pista';
    return null;
  } catch (err) {
    return (err as Error).message;
  }
}

function build(base: PuzzleInput, w: Window, cast: string[], seed: string, id: Pick<ExpresEntry, 'n' | 'date'>): ExpresEntry | null {
  const board = expresBoard(base, { ...id, mirror: w.mirror, r0: w.r0, c0: w.c0, size: w.size, cast });
  const prof = EXPRES_PROFILE[w.size as ExpresSize];
  for (let round = 0; round < 3; round++) {
    const results = generate(board, { level: prof.clueLevel, prof, rng: makeRng(hash(`${seed}-${round}`)), tries: 60, timeMs: 25_000, attemptMs: 6_000, stopAfter: 4 });
    for (const r of results) {
      const s = r.p.size;
      const e: ExpresEntry = {
        ...id, base: base.id, ...(w.mirror ? { mirror: true } : {}), r0: w.r0, c0: w.c0, size: w.size, cast,
        solution: Object.fromEntries(r.p.cast.map((ch) => [ch.id, [Math.floor(r.p.solution[ch.id] / s), r.p.solution[ch.id] % s] as [number, number]])),
        clues: Object.fromEntries(r.p.cast.filter((ch) => !ch.victim).map((ch) => [ch.id, ch.clues])),
        score: Math.round((r.rep.score / r.p.cast.length) * 100) / 100,
        steps: r.rep.steps.length,
      };
      if (!validate(base, e)) return e;
    }
  }
  return null;
}

function describe(base: PuzzleInput, e: ExpresEntry): string {
  const p = compilePuzzle(expresInput(base, e));
  const lines = p.cast.map((ch) => `   ${ch.name}: ${ch.victim ? '(víctima)' : clueText(p, ch)}`);
  return [`${base.id} ${e.size}×${e.size} @${e.r0},${e.c0}${e.mirror ? ' espejo' : ''} · score ${e.score} · ${e.steps} pasos · asesino ${p.murderer}`, ...lines].join('\n');
}

// ------------------------------------------------------------- órdenes

async function tryCmd(id: string, size: ExpresSize, count: number) {
  const base = (await loadInputs()).get(id)!;
  const ws = windows(base, size);
  console.log(`${ws.length} ventanas válidas`);
  for (const w of ws.slice(0, count)) {
    console.log(`@${w.r0},${w.c0} · ${w.score.toFixed(2)} · ${w.note}`);
    const t0 = Date.now();
    const e = build(base, w, mainCast(base, size), `${id}-${w.r0}-${w.c0}`, { n: 0 });
    console.log(e ? describe(base, e) : '   ✘ sin pistas válidas', `(${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  }
}

async function genCmd(only: string[]) {
  const inputs = await loadInputs();
  const order: [string, ExpresSize][] = [...ORDER_5.map((id) => [id, 5] as [string, ExpresSize]), ...ORDER_6.map((id) => [id, 6] as [string, ExpresSize]), ...ORDER_7.map((id) => [id, 7] as [string, ExpresSize])];
  const missing = [...inputs.keys()].filter((id) => !order.some(([o]) => o === id));
  const twice = order.filter(([id], k) => order.findIndex(([o]) => o === id) !== k);
  if (missing.length || twice.length || order.some(([id]) => !inputs.has(id))) throw new Error(`Orden de la colección: faltan ${missing}, repetidos ${twice}, desconocidos ${order.filter(([id]) => !inputs.has(id))}`);
  const prev: ExpresEntry[] = existsSync(COLLECTION) ? JSON.parse(readFileSync(COLLECTION, 'utf8')) : [];
  const out: ExpresEntry[] = [];
  for (const [k, [id, size]] of order.entries()) {
    const n = k + 1;
    const base = inputs.get(id)!;
    // Lo ya generado se conserva tal cual (con su número) mientras siga siendo válido.
    const old = prev.find((e) => e.base === id && e.size === size);
    if (old && !only.includes(id) && !validate(base, old)) { out.push(old); continue; }
    let entry: ExpresEntry | null = null;
    for (const w of windows(base, size).slice(0, 6)) {
      entry = build(base, w, mainCast(base, size), `${id}-${size}-${w.r0}-${w.c0}`, { n: old?.n ?? n });
      if (entry) break;
    }
    if (!entry) { console.log(`✘ ${n} ${id}: sin exprés de ${size}×${size}`); continue; }
    out.push(entry);
    console.log(`✔ ${String(n).padStart(2, '0')} ${id} ${size}×${size} @${entry.r0},${entry.c0} · score ${entry.score} · ${entry.steps} pasos`);
  }
  // Solo al crear la colección: dentro de cada tamaño, de más fácil a más difícil (a igual dificultad, las series más conocidas delante).
  // Una vez publicada no se reordena: el número es la clave del progreso de cada jugador.
  if (process.argv.includes('--ordenar')) {
    const rank = new Map(order.map(([id], k) => [id, k]));
    out.sort((a, b) => a.size - b.size || Math.floor(a.score / 0.6) - Math.floor(b.score / 0.6) || rank.get(a.base)! - rank.get(b.base)!);
    out.forEach((e, k) => { e.n = k + 1; });
  }
  mkdirSync(`${ROOT}src/data/expres`, { recursive: true });
  out.sort((a, b) => a.n - b.n);
  writeFileSync(COLLECTION, `[\n${out.map((e) => JSON.stringify(e)).join(',\n')}\n]\n`);
  console.log(`${out.length}/${order.length} casos exprés en la colección`);
  if (out.length !== order.length) process.exitCode = 1;
}

// ------------------------------------------------------------- los del día

const iso = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
function dates(from: string, days: number): string[] {
  const [y, m, d] = from.split('-').map(Number);
  return Array.from({ length: days }, (_, k) => iso(new Date(Date.UTC(y, m - 1, d + k))));
}
const weekday = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

/** Lado del exprés según el día de la semana (0 = domingo): corto entre semana, algo más largo el fin de semana. */
export const WEEK_SIZE: Record<number, ExpresSize> = { 1: 5, 2: 5, 3: 6, 4: 6, 5: 6, 6: 7, 0: 6 };

/** Qué caso toca cada día: se recorren todos barajados, sin repetir hasta dar la vuelta, y nunca el del caso del día. */
function planDaily(ids: string[], date: string, bigDaily: string | undefined): string {
  const START = '2026-11-01';
  const k = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${START}T00:00:00Z`)) / 86400000);
  const cycle = Math.floor(k / ids.length);
  const rng = makeRng(hash(`expres-${cycle}`));
  const order = ids.map((id) => ({ id, k: rng() })).sort((a, b) => a.k - b.k).map((o) => o.id);
  let id = order[((k % ids.length) + ids.length) % ids.length];
  if (id === bigDaily) id = order[(((k + 7) % ids.length) + ids.length) % ids.length];
  return id;
}

function bigDailyBase(date: string): string | undefined {
  const file = `${ROOT}public/daily/${date.slice(0, 7)}.json`;
  if (!existsSync(file)) return undefined;
  return (JSON.parse(readFileSync(file, 'utf8')) as Record<string, { base: string }>)[date]?.base;
}

async function dailyCmd(from: string, days: number, shard: number, shards: number) {
  const inputs = await loadInputs();
  const ids = [...inputs.keys()].sort();
  mkdirSync(GEN_DIR, { recursive: true });
  for (const [k, date] of dates(from, days).entries()) {
    if (k % shards !== shard) continue;
    const file = `${GEN_DIR}/${date}.json`;
    if (existsSync(file)) continue;
    const size = WEEK_SIZE[weekday(date)];
    const rng = makeRng(hash(`dia-${date}`));
    let entry: ExpresEntry | null = null;
    let baseId = planDaily(ids, date, bigDailyBase(date));
    for (let round = 0; round < 6 && !entry; round++) {
      if (round >= 3) baseId = ids[Math.floor(rng() * ids.length)];
      const base = inputs.get(baseId)!;
      const mirror = rng() < 0.5;
      const ws = windows(base, size, mirror).slice(0, 5);
      if (!ws.length) continue;
      const w = ws[Math.floor(rng() * ws.length)];
      // La víctima y otros al azar, para que no sean siempre los mismos.
      const victim = base.cast.find((c) => c.victim)!.id;
      const others = base.cast.filter((c) => !c.victim).map((c) => ({ id: c.id, k: rng() })).sort((a, b) => a.k - b.k).slice(0, size - 1).map((o) => o.id);
      const cast = [...base.cast.filter((c) => others.includes(c.id)).map((c) => c.id), victim];
      entry = build(base, w, cast, `dia-${date}-${round}`, { n: 0, date });
    }
    if (entry) {
      writeFileSync(file, JSON.stringify(entry));
      console.log(`✔ ${date} ${entry.base} ${size}×${size} · score ${entry.score}`);
    } else {
      console.log(`✘ ${date}: sin exprés`);
    }
  }
}

function mergeCmd() {
  const files = readdirSync(GEN_DIR).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  const byMonth = new Map<string, Record<string, ExpresEntry>>();
  for (const f of files) {
    const e = JSON.parse(readFileSync(`${GEN_DIR}/${f}`, 'utf8')) as ExpresEntry;
    const m = e.date!.slice(0, 7);
    byMonth.set(m, { ...(byMonth.get(m) ?? {}), [e.date!]: e });
  }
  mkdirSync(OUT_DIR, { recursive: true });
  for (const [m, entries] of byMonth) writeFileSync(`${OUT_DIR}/${m}.json`, JSON.stringify(entries));
  const done = files.map((f) => f.slice(0, 10));
  let last = done[0];
  for (const d of done.slice(1)) {
    if (Math.round((Date.parse(`${d}T00:00:00Z`) - Date.parse(`${last}T00:00:00Z`)) / 86400000) !== 1) break;
    last = d;
  }
  writeFileSync(`${OUT_DIR}/index.json`, JSON.stringify({ from: done[0], to: last, months: [...byMonth.keys()] }));
  console.log(`✔ ${files.length} exprés del día en ${byMonth.size} meses · calendario continuo del ${done[0]} al ${last}`);
}

async function checkCmd() {
  const inputs = await loadInputs();
  let bad = 0, n = 0;
  const all: ExpresEntry[] = existsSync(COLLECTION) ? JSON.parse(readFileSync(COLLECTION, 'utf8')) : [];
  const ns = all.map((e) => e.n);
  if (ns.some((x, k) => x !== k + 1)) { bad++; console.log('✘ la colección no está numerada de 1 en adelante'); }
  if (existsSync(OUT_DIR)) {
    for (const f of readdirSync(OUT_DIR).filter((f) => /^\d{4}-\d{2}\.json$/.test(f))) all.push(...Object.values(JSON.parse(readFileSync(`${OUT_DIR}/${f}`, 'utf8')) as Record<string, ExpresEntry>));
  }
  for (const e of all) {
    n++;
    const base = inputs.get(e.base);
    const err = base ? validate(base, e) : 'caso base desconocido';
    if (err) { bad++; console.log(`✘ ${e.date ?? `nº ${e.n}`} ${e.base}: ${err}`); }
  }
  console.log(bad ? `${bad} casos exprés con problemas` : `✔ ${n} casos exprés correctos`);
  process.exit(bad ? 1 : 0);
}

async function main() {
  const args = process.argv.slice(2);
  const opt = (name: string, def: string) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : def;
  };
  const cmd = args[0];
  if (cmd === 'try') await tryCmd(args[1], Number(args[2] ?? 5) as ExpresSize, Number(args[3] ?? 2));
  else if (cmd === 'gen') await genCmd(args.slice(1).filter((x) => !x.startsWith('--')));
  else if (cmd === 'daily') {
    const [k, n] = opt('shard', '0/1').split('/').map(Number);
    await dailyCmd(opt('from', '2026-11-16'), Number(opt('days', '30')), k, n);
  } else if (cmd === 'merge') mergeCmd();
  else if (cmd === 'check') await checkCmd();
  else console.log('uso: expres.ts try <id> <lado> [n] | gen [ids…] | daily [--from AAAA-MM-DD] [--days N] [--shard k/n] | merge | check');
}

if (process.argv[1]?.endsWith('expres.ts')) main();

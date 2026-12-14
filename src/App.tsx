import { lazy, Suspense, useEffect, useState } from 'react';
import { useRoute, navigate } from './router';
import { getPuzzle } from './data/puzzles';
import { getLesson, lessonPuzzle } from './data/academy';
import { SiteFooter, SiteHeader, type Section } from './ui/SiteHeader';
import { Home } from './ui/Home';
import { GameScreen } from './ui/game/GameScreen';
import { ImportProgressModal } from './ui/ShareDialogs';
import { DailyScreen } from './ui/daily/DailyScreen';
import { AchievementToasts } from './ui/AchievementToasts';
import { AccountCenter, maybeWelcome, openAccount } from './ui/account/Account';
import { ExpresCaseScreen, ExpresDailyScreen } from './ui/expres/ExpresScreen';
import { abrirPareja, ParejaCenter } from './ui/live/ParejaDialog';

// Lo que no hace falta para pintar la portada ni para jugar un caso se carga aparte (y se va trayendo en segundo plano).
const chunks = {
  print: () => import('./ui/print/PrintPage'),
  howTo: () => import('./ui/HowTo'),
  settings: () => import('./ui/SettingsPanel'),
  downloads: () => import('./ui/Downloads'),
  archive: () => import('./ui/daily/Archive'),
  stats: () => import('./ui/Stats'),
  secret: () => import('./ui/SecretCase'),
  academy: () => import('./ui/academy/Academy'),
  tutorial: () => import('./ui/tutorial/Tutorial'),
  panel: () => import('./ui/panel/Panel'),
  sala: () => import('./ui/live/SalaScreen'),
  motives: () => import('./data/daily').then((m) => m.loadMotives()),
  expres: () => import('./ui/expres/ExpresPage'),
};
const PrintPage = lazy(chunks.print);
const HowTo = lazy(() => chunks.howTo().then((m) => ({ default: m.HowTo })));
const SettingsPanel = lazy(() => chunks.settings().then((m) => ({ default: m.SettingsPanel })));
const Downloads = lazy(() => chunks.downloads().then((m) => ({ default: m.Downloads })));
const Archive = lazy(() => chunks.archive().then((m) => ({ default: m.Archive })));
const Stats = lazy(() => chunks.stats().then((m) => ({ default: m.Stats })));
const SecretCase = lazy(() => chunks.secret().then((m) => ({ default: m.SecretCase })));
const Academy = lazy(() => chunks.academy().then((m) => ({ default: m.Academy })));
const Tutorial = lazy(() => chunks.tutorial().then((m) => ({ default: m.Tutorial })));
const Panel = lazy(() => chunks.panel().then((m) => ({ default: m.Panel })));
const ImportReportModal = lazy(() => chunks.panel().then((m) => ({ default: m.ImportReportModal })));
const SalaScreen = lazy(() => chunks.sala().then((m) => ({ default: m.SalaScreen })));
const ExpresPage = lazy(() => chunks.expres().then((m) => ({ default: m.ExpresPage })));

/** Con la portada ya pintada, se traen el resto de secciones: así abren al instante y quedan guardadas para jugar sin conexión. */
function warmUp() {
  const all = Object.entries(chunks).filter(([k]) => k !== 'print' && k !== 'panel').map(([, load]) => load);
  const next = () => { const load = all.shift(); if (load) void load().catch(() => undefined).then(() => window.setTimeout(next, 150)); };
  const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (idle) idle(next, { timeout: 4000 }); else window.setTimeout(next, 2500);
}

const Waiting = () => <p className="route-wait" role="status">Abriendo…</p>;

export default function App() {
  const { parts, query } = useRoute();
  const [help, setHelp] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const page = parts[0] ?? '';

  useEffect(() => {
    if (page === 'como-jugar') {
      setHelp(true);
      navigate('/');
    }
    // Enlaces de la cuenta: #/cuenta abre la ventana; #/cuenta/restablecer?token=… viene del correo de «olvidé la contraseña».
    if (page === 'cuenta') {
      if (parts[1] === 'restablecer') openAccount('reset', { token: query.get('token') ?? query.get('reset_token') ?? query.get('code') ?? '' });
      else openAccount();
      history.replaceState(history.state, '', `${location.pathname}${location.search}#/`);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    }
    // #/sala sin código: «Tengo un código».
    if (page === 'sala' && !parts[1]) {
      abrirPareja({ unirme: true });
      navigate('/');
    }
  }, [page, parts, query]);

  useEffect(() => { if (page !== 'imprimir') warmUp(); /* solo al cargar */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ofrecer la cuenta a quien juega sin ella: al llegar a una página del sitio (nunca en mitad de una partida)
  // y solo cuando ya ha resuelto algo; `maybeWelcome` se encarga de no insistir.
  useEffect(() => {
    if (!['', 'expres', 'hoy', 'archivo', 'logros', 'academia'].includes(page) || parts[1]) return;
    const t = window.setTimeout(maybeWelcome, 900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, parts[1]]);

  if (page === 'imprimir') {
    const sub = parts[1] ?? '';
    const special = sub === 'portada' || sub === 'reglas' || sub === 'libro' ? sub : null;
    const p = special ? null : getPuzzle(sub);
    const kind = special ?? ((parts[2] as 'color' | 'bn' | 'solucion') || 'color');
    return (
      <Suspense fallback={null}>
        <PrintPage p={p ?? null} kind={kind} query={query} />
      </Suspense>
    );
  }

  const openHelp = () => setHelp(true);
  const openSettings = () => setSettingsOpen(true);
  const overlays = (
    <>
      <Suspense fallback={null}>
        {help && <HowTo onClose={() => setHelp(false)} />}
        {settingsOpen && <SettingsPanel onClose={() => setSettingsOpen(false)} />}
      </Suspense>
      <AchievementToasts />
      <AccountCenter />
      <ParejaCenter />
    </>
  );

  // Pantallas de juego (sin la cabecera del sitio)
  let game: React.ReactNode = null;
  if (page === 'caso') {
    const p = getPuzzle(parts[1] ?? '');
    if (p) game = <GameScreen key={p.id} p={p} reto={query.get('reto')} onHelp={openHelp} onSettings={openSettings} />;
  } else if (page === 'diario') {
    game = <DailyScreen key={parts[1] ?? 'hoy'} date={parts[1]} reto={query.get('reto')} onHelp={openHelp} onSettings={openSettings} />;
  } else if (page === 'academia' && parts[1]) {
    const l = getLesson(parts[1]);
    if (l) {
      const p = lessonPuzzle(l);
      game = <GameScreen key={p.id} p={p} reto={null} onHelp={openHelp} onSettings={openSettings} />;
    }
  } else if (page === 'expres' && parts[1]) {
    // «#/expres/07» es de la colección; «#/expres/hoy» o una fecha, el del día.
    game = /^\d{1,3}$/.test(parts[1])
      ? <ExpresCaseScreen key={parts[1]} n={Number(parts[1])} reto={query.get('reto')} onHelp={openHelp} onSettings={openSettings} />
      : <ExpresDailyScreen key={parts[1]} date={parts[1] === 'hoy' ? undefined : parts[1]} reto={query.get('reto')} onHelp={openHelp} onSettings={openSettings} />;
  } else if (page === 'tutorial') {
    game = <Tutorial onHelp={openHelp} onSettings={openSettings} />;
  } else if (page === 'sala' && parts[1]) {
    game = <SalaScreen key={parts[1]} codigo={parts[1].toUpperCase()} onHelp={openHelp} onSettings={openSettings} />;
  }
  if (game) {
    return (
      <>
        <Suspense fallback={<Waiting />}>{game}</Suspense>
        {overlays}
      </>
    );
  }

  const section: Section | null = page === 'descargas' ? 'downloads' : page === 'archivo' || page === 'hoy' ? 'daily' : page === 'expres' ? 'expres' : page === 'logros' ? 'stats' : page === 'academia' ? 'academy' : page === 'panel' || page === 'secreto' ? null : 'home';
  return (
    <div className="site">
      <SiteHeader current={section} onHelp={openHelp} onSettings={openSettings} />
      <main className="site-main">
        <Suspense fallback={<Waiting />}>
        {page === 'descargas' ? <Downloads />
          : page === 'archivo' || page === 'hoy' ? <Archive />
          : page === 'logros' ? <Stats />
          : page === 'academia' ? <Academy />
          : page === 'expres' ? <ExpresPage />
          : page === 'panel' ? <Panel />
          : page === 'secreto' ? <SecretCase />
          : <Home onHelp={openHelp} onSettings={openSettings} />}
        </Suspense>
      </main>
      <SiteFooter />
      {overlays}
      {page === 'progreso' && parts[1] && <ImportProgressModal payload={parts[1]} />}
      {page === 'informe' && parts[1] && <Suspense fallback={null}><ImportReportModal payload={parts[1]} /></Suspense>}
    </div>
  );
}

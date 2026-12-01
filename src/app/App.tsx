import { lazy, Suspense, useEffect, useState, type ComponentType } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useRoute, navigate, match } from './router';
import { ALL, PRIMARY } from './nav';
import { useSnapshot, store } from '@/state/store';
import { Skeleton, Toaster, cx } from '@/ui/kit';
import { applyStatusBar } from '@/native/platform';
import { setHapticsEnabled, tap } from '@/native/haptics';
import { rescheduleAll } from '@/native/notifications';

const Dashboard = lazy(() => import('@/features/dashboard/Dashboard'));
const Training = lazy(() => import('@/features/training/Training'));
const SessionView = lazy(() => import('@/features/training/Session'));
const ExerciseView = lazy(() => import('@/features/training/ExerciseDetail'));
const ProgramView = lazy(() => import('@/features/training/Program'));
const ArmsView = lazy(() => import('@/features/training/Arms'));
const HistoryView = lazy(() => import('@/features/training/History'));
const Nutrition = lazy(() => import('@/features/nutrition/Nutrition'));
const Micros = lazy(() => import('@/features/nutrition/Micros'));
const Adaptive = lazy(() => import('@/features/nutrition/Adaptive'));
const Foods = lazy(() => import('@/features/nutrition/Foods'));
const MealPlanView = lazy(() => import('@/features/nutrition/MealPlan'));
const Recovery = lazy(() => import('@/features/recovery/Recovery'));
const CheckIn = lazy(() => import('@/features/recovery/CheckIn'));
const RestDay = lazy(() => import('@/features/recovery/RestDay'));
const Protocols = lazy(() => import('@/features/recovery/Protocols'));
const Sleep = lazy(() => import('@/features/sleep/Sleep'));
const SleepLogView = lazy(() => import('@/features/sleep/SleepLogForm'));
const Routine = lazy(() => import('@/features/sleep/Routine'));
const Caffeine = lazy(() => import('@/features/sleep/Caffeine'));
const NonRestorative = lazy(() => import('@/features/sleep/NonRestorative'));
const SleepSupps = lazy(() => import('@/features/sleep/SleepSupplements'));
const Supplements = lazy(() => import('@/features/supplements/Supplements'));
const ProductView = lazy(() => import('@/features/supplements/ProductDetail'));
const IngredientView = lazy(() => import('@/features/supplements/IngredientDetail'));
const Compare = lazy(() => import('@/features/supplements/Compare'));
const Creatine = lazy(() => import('@/features/supplements/Creatine'));
const Hydration = lazy(() => import('@/features/hydration/Hydration'));
const Body = lazy(() => import('@/features/body/Body'));
const Reports = lazy(() => import('@/features/reports/Reports'));
const Library = lazy(() => import('@/features/library/Library'));
const Settings = lazy(() => import('@/features/settings/Settings'));
const More = lazy(() => import('@/features/more/More'));
const Onboarding = lazy(() => import('@/features/onboarding/Onboarding'));

type R = { pattern: string; C: ComponentType<{ params: Record<string, string> }> };
const ROUTES: R[] = [
  { pattern: '/', C: Dashboard },
  { pattern: '/treino', C: Training },
  { pattern: '/treino/sessao/:id', C: SessionView },
  { pattern: '/treino/exercicio/:id', C: ExerciseView },
  { pattern: '/treino/programa', C: ProgramView },
  { pattern: '/treino/bracos', C: ArmsView },
  { pattern: '/treino/historico', C: HistoryView },
  { pattern: '/nutricao', C: Nutrition },
  { pattern: '/nutricao/micros', C: Micros },
  { pattern: '/nutricao/adaptativa', C: Adaptive },
  { pattern: '/nutricao/alimentos', C: Foods },
  { pattern: '/nutricao/plano', C: MealPlanView },
  { pattern: '/recuperacao', C: Recovery },
  { pattern: '/recuperacao/checkin', C: CheckIn },
  { pattern: '/recuperacao/dia', C: RestDay },
  { pattern: '/recuperacao/protocolos', C: Protocols },
  { pattern: '/sono', C: Sleep },
  { pattern: '/sono/registro', C: SleepLogView },
  { pattern: '/sono/rotina', C: Routine },
  { pattern: '/sono/cafeina', C: Caffeine },
  { pattern: '/sono/nao-reparador', C: NonRestorative },
  { pattern: '/sono/suplementos', C: SleepSupps },
  { pattern: '/suplementos', C: Supplements },
  { pattern: '/suplementos/produto/:id', C: ProductView },
  { pattern: '/suplementos/ingrediente/:id', C: IngredientView },
  { pattern: '/suplementos/comparar', C: Compare },
  { pattern: '/suplementos/creatina', C: Creatine },
  { pattern: '/hidratacao', C: Hydration },
  { pattern: '/corpo', C: Body },
  { pattern: '/relatorios', C: Reports },
  { pattern: '/biblioteca', C: Library },
  { pattern: '/config', C: Settings },
  { pattern: '/mais', C: More },
];

function resolve(path: string) {
  const p = path.split('?')[0];
  for (const r of ROUTES) {
    const m = match(r.pattern, p);
    if (m) return { C: r.C, params: m };
  }
  return { C: Dashboard, params: {} };
}

function useTheme() {
  const s = useSnapshot();
  const prefs = s.preferences[0];
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const l = () => setSystemDark(mq.matches);
    mq.addEventListener('change', l);
    return () => mq.removeEventListener('change', l);
  }, []);
  const theme = !prefs || prefs.theme === 'system' ? (systemDark ? 'dark' : 'light') : prefs.theme;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0C0E10' : '#F4F5F6');
    applyStatusBar(theme);
  }, [theme]);
  const rm = prefs?.reducedMotion ?? 'system';
  useEffect(() => {
    document.documentElement.dataset.reducedMotion = rm === 'on' ? 'true' : 'false';
  }, [rm]);
  useEffect(() => setHapticsEnabled(prefs?.haptics ?? true), [prefs?.haptics]);
  return { reducedMotion: rm === 'on' ? 'always' : rm === 'off' ? 'never' : 'user' } as const;
}

function Fallback() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 pt-8 md:px-8" aria-busy="true" aria-label="Carregando">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-40 w-full" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
    </div>
  );
}

export default function App() {
  const path = useRoute();
  const snap = useSnapshot();
  const motionCfg = useTheme();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('hos.sidebar') === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (store.ready) rescheduleAll(snap.reminders, snap.preferences[0], snap.supplementPlans, snap.profile[0]?.timezone).catch(() => undefined);
    // reschedule when reminder config or plans change
  }, [snap.reminders, snap.preferences, snap.supplementPlans]);

  const prefs = snap.preferences[0];
  if (prefs && !prefs.onboardingDone) {
    return (
      <MotionConfig reducedMotion={motionCfg.reducedMotion}>
        <Suspense fallback={<Fallback />}>
          <Onboarding />
        </Suspense>
        <Toaster />
      </MotionConfig>
    );
  }
  const { C, params } = resolve(path);
  return (
    <MotionConfig reducedMotion={motionCfg.reducedMotion}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">
        Pular para o conteúdo
      </a>
      <div className="pt-safe flex min-h-full">
        {/* Desktop sidebar */}
        <aside className={cx('sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-bg-2 transition-[width] md:flex', collapsed ? 'w-[76px]' : 'w-[248px]')} aria-label="Módulos">
          <div className="flex h-16 items-center justify-between gap-2 px-4">
            {!collapsed && (
              <div className="flex items-center gap-2">
                <img src="/icon.svg" alt="" className="size-7" />
                <span className="text-[15px] font-semibold tracking-[-0.01em]">Hypertrophy OS</span>
              </div>
            )}
            <button
              onClick={() => {
                setCollapsed((c) => {
                  try {
                    localStorage.setItem('hos.sidebar', c ? '0' : '1');
                  } catch {
                    /* ignore */
                  }
                  return !c;
                });
              }}
              className="flex size-10 items-center justify-center rounded-xl text-text-2 hover:bg-surface-2 hover:text-text"
              aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
            >
              {collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
            </button>
          </div>
          <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
            {ALL.map((n) => {
              const active = n.match(path.split('?')[0]);
              return (
                <a
                  key={n.to}
                  href={`#${n.to}`}
                  aria-current={active ? 'page' : undefined}
                  title={collapsed ? n.label : undefined}
                  className={cx('flex h-10 items-center gap-3 rounded-xl px-3 text-sm transition', active ? 'bg-surface-2 font-medium text-text' : 'text-text-2 hover:bg-surface hover:text-text', collapsed && 'justify-center px-0')}
                >
                  <n.icon className={cx('size-[18px] shrink-0', active && 'text-accent-ink')} aria-hidden />
                  {!collapsed && <span className="truncate">{n.label}</span>}
                </a>
              );
            })}
          </nav>
        </aside>

        <main id="main" className="min-w-0 flex-1">
          <Suspense fallback={<Fallback />}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={path.split('?')[0]} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18, ease: 'easeOut' }}>
                <C params={params} />
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-[color-mix(in_srgb,var(--bg-2)_92%,transparent)] backdrop-blur-md md:hidden" aria-label="Navegação principal">
        <ul className="mx-auto flex max-w-lg">
          {PRIMARY.map((n) => {
            const active = n.match(path.split('?')[0]);
            return (
              <li key={n.to} className="flex-1">
                <button
                  onClick={() => {
                    tap();
                    navigate(n.to);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className="relative flex h-16 w-full flex-col items-center justify-center gap-1 text-[11px] font-medium"
                >
                  {active && <motion.span layoutId="nav-pill" className="absolute top-2 h-8 w-14 rounded-full bg-surface-3" transition={{ type: 'spring', bounce: 0.2, duration: 0.4 }} />}
                  <n.icon className={cx('relative size-[22px]', active ? 'text-accent-ink' : 'text-text-2')} aria-hidden />
                  <span className={cx('relative', active ? 'text-text' : 'text-text-2')}>{n.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <Toaster />
    </MotionConfig>
  );
}

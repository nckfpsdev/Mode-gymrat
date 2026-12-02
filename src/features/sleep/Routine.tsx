import { useEffect, useState } from 'react';
import { Check, MoonStar, Play, Pause, RotateCcw, Sunrise, Wind } from 'lucide-react';
import { motion } from 'motion/react';
import { useCtx, actions } from '@/state/actions';
import { query, useRoute } from '@/app/router';
import { hm } from '@/domain/time';
import { Button, Card, CardTitle, Page, Segmented, Toggle, cx } from '@/ui/kit';
import { success } from '@/native/haptics';

export default function Routine() {
  const c = useCtx();
  const route = useRoute();
  const [kind, setKind] = useState<'evening' | 'morning'>(query(route).get('m') ? 'morning' : 'evening');
  const [night, setNight] = useState(() => document.documentElement.dataset.night === 'true');
  useEffect(() => {
    document.documentElement.dataset.night = night ? 'true' : 'false';
    return () => { document.documentElement.dataset.night = 'false'; };
  }, [night]);
  const steps = c.prefs.routine.filter((r) => r.kind === kind).sort((a, b) => hm(a.time) - hm(b.time));
  const log = c.s.routineLogs.find((r) => r.id === `${c.today}:${kind}`);
  const nowMin = hm(new Intl.DateTimeFormat('en-GB', { timeZone: c.tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(c.now));
  return (
    <Page title={kind === 'evening' ? 'Rotina noturna' : 'Rotina da manhã'} back="/sono">
      <Segmented label="Rotina" value={kind} onChange={setKind} options={[{ value: 'evening', label: 'Noite' }, { value: 'morning', label: 'Manhã' }]} />
      {kind === 'evening' && <Card><Toggle checked={night} onChange={setNight} label="Modo noturno" description="Cores mais quentes e escuras, sem animações chamativas." /></Card>}
      <Card>
        <CardTitle icon={kind === 'evening' ? MoonStar : Sunrise} color="var(--sleep)" hint={`${log?.done.length ?? 0} de ${steps.length} concluídos hoje`}>Linha do tempo</CardTitle>
        <ol className="relative ml-2 border-l border-line">
          {steps.map((s) => {
            const done = log?.done.includes(s.id);
            const current = !done && nowMin >= hm(s.time) - 10 && nowMin < hm(s.time) + 30;
            return (
              <li key={s.id} className="mb-1 ml-4">
                <span className={cx('absolute -left-[9px] mt-3 size-4 rounded-full border-2', done ? 'border-transparent bg-accent' : current ? 'border-[var(--sleep)] bg-surface' : 'border-line bg-surface')} aria-hidden />
                <button onClick={() => actions.toggleRoutine(c.today, kind, s.id)} className={cx('flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-surface-2', current && 'bg-surface-2')} role="checkbox" aria-checked={!!done}>
                  <span className="tabular w-12 text-sm text-text-2">{s.time}</span>
                  <span className={cx('flex-1 text-[15px]', done && 'text-text-2 line-through')}>{s.label}</span>
                  {done && <Check className="size-4 text-accent-ink" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ol>
        <p className="mt-2 text-xs text-text-3">Horários editáveis em Configurações → Sono. Pular um passo não é falha — o objetivo é uma rotina sustentável.</p>
      </Card>
      {kind === 'evening' && (
        <>
          <Bedroom />
          <Breathing />
          <div className="grid gap-4 md:grid-cols-2">
            <Countdown title="Leitura" minutes={20} />
            <Countdown title="Relaxamento" minutes={10} />
          </div>
        </>
      )}
    </Page>
  );
}

function Countdown({ title, minutes }: { title: string; minutes: number }) {
  const [total, setTotal] = useState(minutes * 60);
  const [left, setLeft] = useState(minutes * 60);
  const [run, setRun] = useState(false);
  useEffect(() => {
    if (!run) return;
    const end = Date.now() + left * 1000;
    const t = setInterval(() => {
      const l = Math.max(0, Math.round((end - Date.now()) / 1000));
      setLeft(l);
      if (l === 0) { setRun(false); success(); }
    }, 500);
    return () => clearInterval(t);
  }, [run]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Card>
      <CardTitle>{title}</CardTitle>
      <p className="tabular text-center text-4xl font-light" role="timer" aria-label={`${title}: ${Math.floor(left / 60)} minutos restantes`}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</p>
      <div className="mt-3 flex justify-center gap-2">
        {[10, 20, 30].map((m) => <Button key={m} size="sm" variant="ghost" onClick={() => { setRun(false); setTotal(m * 60); setLeft(m * 60); }}>{m} min</Button>)}
      </div>
      <div className="mt-2 flex justify-center gap-2">
        <Button size="sm" variant="primary" icon={run ? Pause : Play} onClick={() => setRun((r) => !r)}>{run ? 'Pausar' : 'Iniciar'}</Button>
        <Button size="sm" icon={RotateCcw} onClick={() => { setRun(false); setLeft(total); }}>Zerar</Button>
      </div>
    </Card>
  );
}

function Breathing() {
  const [on, setOn] = useState(false);
  const [phase, setPhase] = useState<'in' | 'out'>('in');
  const [cycles, setCycles] = useState(0);
  useEffect(() => {
    if (!on) return;
    let p: 'in' | 'out' = 'in';
    setPhase('in');
    let t: ReturnType<typeof setTimeout>;
    const step = () => {
      t = setTimeout(() => {
        p = p === 'in' ? 'out' : 'in';
        setPhase(p);
        if (p === 'in') setCycles((x) => x + 1);
        step();
      }, p === 'in' ? 4000 : 6000);
    };
    step();
    return () => clearTimeout(t);
  }, [on]);
  return (
    <Card>
      <CardTitle icon={Wind} color="var(--sleep)">Respiração guiada</CardTitle>
      <div className="flex flex-col items-center py-4">
        <motion.div
          className="flex size-40 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--sleep)_18%,transparent)]"
          animate={{ scale: on ? (phase === 'in' ? 1.15 : 0.8) : 0.9 }}
          transition={{ duration: on ? (phase === 'in' ? 4 : 6) : 0.3, ease: 'easeInOut' }}
          aria-hidden
        >
          <span className="text-lg text-text">{on ? (phase === 'in' ? 'Inspire' : 'Expire') : 'Pronto'}</span>
        </motion.div>
        <p className="sr-only" aria-live="polite">{on ? (phase === 'in' ? 'Inspire' : 'Expire') : ''}</p>
        <p className="mt-3 text-xs text-text-3">{cycles} ciclo(s)</p>
        <Button className="mt-2" variant={on ? 'secondary' : 'primary'} icon={on ? Pause : Play} onClick={() => { setOn((o) => !o); setCycles(0); }}>{on ? 'Parar' : 'Começar'}</Button>
      </div>
    </Card>
  );
}

const BEDROOM: [string, string][] = [['temp', 'Fresco'], ['dark', 'Escuro'], ['noise', 'Silêncio'], ['air', 'Ventilado'], ['screens', 'Celular longe'], ['light', 'Luz quente']];

function Bedroom() {
  const c = useCtx();
  const log = c.s.routineLogs.find((r) => r.id === `${c.today}:bedroom`);
  return (
    <Card className="!p-3">
      <CardTitle>Quarto</CardTitle>
      <div className="flex flex-wrap gap-2">
        {BEDROOM.map(([id, label]) => {
          const on = !!log?.done.includes(id);
          return (
            <button key={id} aria-pressed={on} onClick={() => actions.toggleRoutine(c.today, 'bedroom', id)} className={cx('inline-flex h-9 items-center gap-1 rounded-lg px-3 text-[13px]', on ? 'bg-[color-mix(in_srgb,var(--good)_16%,transparent)] text-good' : 'bg-surface-2 text-text-2')}>
              {on && <Check className="size-3.5" aria-hidden />}{label}
            </button>
          );
        })}
      </div>
    </Card>
  );
}

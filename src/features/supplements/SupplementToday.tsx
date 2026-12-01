import { Check, Undo2 } from 'lucide-react';
import { useCtx, actions } from '@/state/actions';
import { intakeId } from '@/domain/supplements';
import { Button, cx, toast } from '@/ui/kit';
import { navigate } from '@/app/router';

/** Today's approved supplement schedule with duplicate-safe intake registration. */
export function SupplementToday({ date }: { date?: string }) {
  const c = useCtx();
  const day = date ?? c.today;
  const plans = c.s.supplementPlans.filter((p) => p.active);
  if (!plans.length) {
    return (
      <div className="text-sm text-text-2">
        Nenhum suplemento ativo. <button className="text-accent-ink underline" onClick={() => navigate('/suplementos')}>Ver Supplement Lab</button>
      </div>
    );
  }
  return (
    <ul className="space-y-2">
      {plans.flatMap((p) =>
        (p.times.length ? p.times : ['—']).map((t, slot) => {
          const id = intakeId(p.id, day, slot);
          const taken = c.s.supplementIntakes.find((i) => i.id === id);
          return (
            <li key={id} className="flex items-center gap-3 rounded-xl bg-surface-2/60 px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{p.name}</p>
                <p className="text-xs text-text-2">{p.dose.toLocaleString('pt-BR')} {p.doseUnit} · {t}</p>
              </div>
              {taken ? (
                <button onClick={() => actions.undoIntake(id)} className={cx('inline-flex h-9 items-center gap-1.5 rounded-xl bg-[color-mix(in_srgb,var(--good)_16%,transparent)] px-3 text-xs font-semibold text-good')} aria-label={`${p.name} registrado. Toque para desfazer.`}>
                  <Check className="size-4" aria-hidden /> Tomado <Undo2 className="size-3.5 opacity-60" aria-hidden />
                </button>
              ) : (
                <Button size="sm" variant="primary" onClick={async () => {
                  const r = await actions.registerIntake(p, day, slot);
                  if (r.duplicate) toast('Já registrado hoje — não dobre a dose.', 'warn');
                }}>Registrar</Button>
              )}
            </li>
          );
        }),
      )}
      <li className="px-1 text-[11px] text-text-3">Esqueceu um dia? Apenas retome no dia seguinte — nunca dobre a dose.</li>
    </ul>
  );
}

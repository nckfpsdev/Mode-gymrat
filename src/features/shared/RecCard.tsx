import { ChevronRight, X } from 'lucide-react';
import type { DailyRecommendation } from '@/domain/insights';
import { actions } from '@/state/actions';
import { navigate } from '@/app/router';
import { Badge, Disclosure, cx } from '@/ui/kit';

const MOD: Record<DailyRecommendation['module'], { label: string; color: string }> = {
  nutrition: { label: 'Nutrição', color: 'var(--carbs)' },
  training: { label: 'Treino', color: 'var(--accent-ink)' },
  recovery: { label: 'Recuperação', color: 'var(--recovery)' },
  sleep: { label: 'Sono', color: 'var(--sleep)' },
  hydration: { label: 'Hidratação', color: 'var(--info)' },
  supplements: { label: 'Suplementos', color: 'var(--fat)' },
  body: { label: 'Corpo', color: 'var(--protein)' },
  safety: { label: 'Atenção', color: 'var(--crit)' },
};

export function RecCard({ r, today }: { r: DailyRecommendation; today: string }) {
  const m = MOD[r.module];
  return (
    <article className={cx('rounded-2xl border border-line bg-surface-2/50 p-3.5', r.module === 'safety' && 'border-[color-mix(in_srgb,var(--crit)_40%,transparent)]')}>
      <div className="flex items-start gap-3">
        <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: m.color }} aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold tracking-wide text-text-3 uppercase">{m.label}</span>
            <Badge tone="neutral">Confiança {r.confidence}</Badge>
          </div>
          <h3 className="mt-1 text-[15px] leading-snug font-semibold">{r.title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-text-2">{r.body}</p>
          {(r.evidence.filter(Boolean).length > 0 || r.limitations !== '—') && (
            <div className="mt-2">
              <Disclosure summary={<span className="text-xs text-text-2">Por quê? Dados e limitações</span>}>
                <ul className="list-disc space-y-1 pl-4 text-xs">
                  {r.evidence.filter(Boolean).map((e) => <li key={e}>{e}</li>)}
                </ul>
                {r.limitations !== '—' && <p className="mt-2 text-xs text-text-3">Limitações: {r.limitations}</p>}
              </Disclosure>
            </div>
          )}
          <div className="mt-2 flex items-center gap-1">
            {r.action && (
              <button onClick={() => navigate(r.action!.route)} className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-sm font-medium text-accent-ink hover:bg-surface-3">
                {r.action.label} <ChevronRight className="size-4" aria-hidden />
              </button>
            )}
            {r.module !== 'safety' && (
              <button onClick={() => actions.dismissRec(today, r.key)} className="ml-auto inline-flex h-9 items-center gap-1 rounded-lg px-2 text-xs text-text-3 hover:bg-surface-3 hover:text-text-2" aria-label={`Dispensar: ${r.title}`}>
                <X className="size-3.5" aria-hidden /> Dispensar hoje
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

import { Check, RotateCcw } from 'lucide-react';
import type { ChecklistItem } from '@/domain/insights';
import { actions } from '@/state/actions';
import { navigate } from '@/app/router';
import { cx } from '@/ui/kit';
import { tap } from '@/native/haptics';

export function Checklist({ items, date, compact }: { items: ChecklistItem[]; date: string; compact?: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((it) => (
        <li key={it.key} className={cx('flex items-center gap-2.5', compact ? 'py-1.5' : 'py-2.5')}>
          <button
            role="checkbox"
            aria-checked={it.done}
            aria-label={it.label}
            onClick={() => {
              tap();
              actions.setChecklist(date, it.key, !it.done);
            }}
            className={cx('flex shrink-0 items-center justify-center rounded-md border transition active:scale-90', compact ? 'size-6' : 'size-7', it.done ? 'border-transparent bg-accent text-on-accent' : 'border-line-strong bg-bg-2')}
          >
            {it.done && <Check className="size-4" strokeWidth={3} aria-hidden />}
          </button>
          <button className="min-w-0 flex-1 text-left" onClick={() => it.route && navigate(it.route)}>
            <span className={cx('block text-sm', it.done && 'text-text-2')}>{it.label}</span>
            {!compact && (
              <span className="block text-xs text-text-3">
                {it.detail ? `${it.detail} · ` : ''}
                {it.overridden ? 'ajustado manualmente' : it.auto === null ? 'aguardando dados' : 'automático pelos registros'}
              </span>
            )}
          </button>
          {it.overridden && (
            <button onClick={() => actions.clearChecklistOverride(date, it.key)} className="flex size-9 items-center justify-center rounded-lg text-text-3 hover:bg-surface-2" aria-label={`Voltar ao automático: ${it.label}`}>
              <RotateCcw className="size-4" aria-hidden />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

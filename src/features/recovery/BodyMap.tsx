import { useState } from 'react';
import type { MuscleState, MuscleStatus } from '@/domain/recovery';
import { MUSCLE_STATE_LABEL } from '@/domain/recovery';
import { MUSCLES, type Muscle } from '@/domain/training';
import { Segmented, cx } from '@/ui/kit';

/**
 * Accessible, stylised anatomical map (front/back). Each region is keyboard
 * focusable and announces its state; colour is paired with a pattern for
 * "insufficient data" and with the text legend, never colour alone.
 */
const FILL: Record<MuscleState, string> = {
  no_recent: 'var(--surface-3)',
  residual: 'var(--warn)',
  favorable: 'var(--good)',
  sore: 'var(--crit)',
  insufficient: 'url(#hatch)',
};

type Shape = { m: Muscle; d: string };
const mirror = (d: string) => d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, x, y) => `${200 - Number(x)},${y}`);
const pair = (m: Muscle, d: string): Shape[] => [{ m, d }, { m, d: mirror(d) }];

const FRONT: Shape[] = [
  ...pair('delts', 'M70,70 C58,70 50,80 50,94 C56,92 62,90 70,92 C72,84 74,76 70,70 Z'),
  ...pair('chest', 'M74,74 C86,70 96,72 99,76 L99,104 C90,110 80,110 72,102 C70,92 70,82 74,74 Z'),
  ...pair('biceps', 'M50,98 C56,96 62,96 66,100 C66,118 62,134 56,140 C50,136 46,120 50,98 Z'),
  ...pair('forearms', 'M54,146 C60,144 64,146 64,150 C62,170 56,190 50,198 C44,196 42,186 44,174 C46,162 50,152 54,146 Z'),
  { m: 'abs', d: 'M84,112 C94,108 106,108 116,112 L116,178 C106,186 94,186 84,178 Z' },
  ...pair('quads', 'M78,206 C86,200 96,204 98,212 L96,268 C92,282 84,284 80,276 C74,256 72,228 78,206 Z'),
];
const BACK: Shape[] = [
  { m: 'upper_back', d: 'M86,62 C92,58 108,58 114,62 L126,80 C116,92 108,104 100,112 C92,104 84,92 74,80 Z' },
  ...pair('delts', 'M70,70 C58,70 50,80 50,94 C56,92 62,90 70,92 C72,84 74,76 70,70 Z'),
  ...pair('lats', 'M74,86 C82,96 92,106 98,116 L96,148 C88,152 82,148 78,140 C74,124 72,104 74,86 Z'),
  ...pair('triceps', 'M50,98 C56,96 62,96 66,100 C66,118 62,134 56,140 C50,136 46,120 50,98 Z'),
  ...pair('forearms', 'M54,146 C60,144 64,146 64,150 C62,170 56,190 50,198 C44,196 42,186 44,174 C46,162 50,152 54,146 Z'),
  ...pair('glutes', 'M78,178 C86,172 96,174 99,182 L99,208 C92,214 82,214 78,206 C75,196 75,186 78,178 Z'),
  ...pair('hamstrings', 'M78,216 C86,212 96,214 98,220 L96,270 C92,280 84,282 80,274 C75,256 74,234 78,216 Z'),
  ...pair('calves', 'M80,292 C86,286 94,288 96,296 C96,314 92,330 88,338 C82,336 78,324 78,310 C78,302 78,296 80,292 Z'),
];

function Silhouette() {
  return (
    <g fill="var(--surface-2)" stroke="var(--border)" strokeWidth="1">
      <circle cx="100" cy="34" r="17" />
      <rect x="92" y="48" width="16" height="12" rx="4" />
      <path d="M68,64 C80,58 120,58 132,64 C142,70 150,82 152,96 L158,150 C160,176 154,196 150,204 L140,200 C138,182 136,166 132,150 L126,180 C128,190 126,198 124,206 L122,300 C122,320 118,346 112,362 L104,362 C104,340 102,320 102,300 L100,220 L98,300 C98,320 96,340 96,362 L88,362 C82,346 78,320 78,300 L76,206 C74,198 72,190 74,180 L68,150 C64,166 62,182 60,200 L50,204 C46,196 40,176 42,150 L48,96 C50,82 58,70 68,64 Z" />
    </g>
  );
}

export function BodyMap({ statuses, selected, onSelect }: { statuses: MuscleStatus[]; selected: Muscle | null; onSelect: (m: Muscle) => void }) {
  const [side, setSide] = useState<'front' | 'back'>('front');
  const by = Object.fromEntries(statuses.map((s) => [s.muscle, s])) as Record<Muscle, MuscleStatus>;
  const shapes = side === 'front' ? FRONT : BACK;
  return (
    <div>
      <div className="mx-auto mb-2 max-w-[200px]"><Segmented size="sm" label="Vista" value={side} onChange={setSide} options={[{ value: 'front', label: 'Frente' }, { value: 'back', label: 'Costas' }]} /></div>
      <svg viewBox="30 10 140 360" className="mx-auto h-[260px] w-auto" role="group" aria-label={`Mapa muscular — ${side === 'front' ? 'frente' : 'costas'}`}>
        <defs>
          <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="var(--surface-3)" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="var(--text-3)" strokeWidth="1.5" />
          </pattern>
        </defs>
        <Silhouette />
        {shapes.map((s, i) => {
          const st = by[s.m];
          const isSel = selected === s.m;
          return (
            <path
              key={`${s.m}${i}`}
              d={s.d}
              fill={FILL[st?.state ?? 'insufficient']}
              fillOpacity={st?.state === 'no_recent' ? 1 : 0.85}
              stroke={isSel ? 'var(--text)' : 'var(--surface)'}
              strokeWidth={isSel ? 2.5 : 1.5}
              tabIndex={i % 2 === 0 || s.m === 'abs' || s.m === 'upper_back' ? 0 : -1}
              role="button"
              aria-label={`${MUSCLES[s.m]}: ${MUSCLE_STATE_LABEL[st?.state ?? 'insufficient']}`}
              aria-pressed={isSel}
              className="cursor-pointer outline-none transition-[fill-opacity] hover:fill-opacity-100 focus-visible:stroke-[var(--accent-ink)]"
              onClick={() => onSelect(s.m)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect(s.m))}
            />
          );
        })}
      </svg>
      <ul className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] text-text-2" aria-label="Legenda">
        {(Object.keys(MUSCLE_STATE_LABEL) as MuscleState[]).map((k) => (
          <li key={k} className="flex items-center gap-1.5">
            <svg width="12" height="12" aria-hidden><rect width="12" height="12" rx="3" fill={FILL[k]} /></svg>
            <span className={cx(k === 'insufficient' && 'italic')}>{MUSCLE_STATE_LABEL[k]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

import { forwardRef, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ChevronRight, Info, X, type LucideIcon } from 'lucide-react';
import { tap } from '@/native/haptics';
import { navigate } from '@/app/router';
import type { Provenance } from '@/domain/schemas';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// ───────────────────────────── Layout ─────────────────────────────

export function Page({ title, subtitle, actions, children, back }: { title: string; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode; back?: string }) {
  useEffect(() => {
    document.title = `${title} · Hypertrophy OS`;
  }, [title]);
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-28 md:px-8 md:pb-12">
      <header className="flex items-end justify-between gap-3 pt-5 pb-4 md:pt-8">
        <div className="min-w-0">
          {back && (
            <button onClick={() => navigate(back)} className="mb-1 -ml-1 inline-flex items-center gap-1 rounded-lg px-1 py-1 text-sm text-text-2 hover:text-text">
              <ChevronRight className="size-4 rotate-180" aria-hidden /> Voltar
            </button>
          )}
          <h1 className="truncate text-[26px] leading-tight font-semibold tracking-[-0.02em] md:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-text-2">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </header>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

export function Card({ children, className, as: As = 'section', tone, ...rest }: { children: ReactNode; className?: string; as?: 'section' | 'div' | 'article'; tone?: 'default' | 'accent' | 'sleep' | 'recovery' | 'warn' | 'crit' } & React.HTMLAttributes<HTMLElement>) {
  const toneCls = {
    default: '',
    accent: 'ring-1 ring-inset ring-[color-mix(in_srgb,var(--accent)_30%,transparent)]',
    sleep: 'bg-[color-mix(in_srgb,var(--sleep)_7%,var(--surface))]',
    recovery: 'bg-[color-mix(in_srgb,var(--recovery)_7%,var(--surface))]',
    warn: 'bg-[color-mix(in_srgb,var(--warn)_9%,var(--surface))] ring-1 ring-inset ring-[color-mix(in_srgb,var(--warn)_35%,transparent)]',
    crit: 'bg-[color-mix(in_srgb,var(--crit)_10%,var(--surface))] ring-1 ring-inset ring-[color-mix(in_srgb,var(--crit)_40%,transparent)]',
  }[tone ?? 'default'];
  return (
    <As className={cx('rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-[var(--shadow-card)] md:p-5', toneCls, className)} {...rest}>
      {children}
    </As>
  );
}

export function CardTitle({ icon: Icon, children, action, hint, color }: { icon?: LucideIcon; children: ReactNode; action?: ReactNode; hint?: ReactNode; color?: string }) {
  return (
    <div className="mb-3 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em]">
          {Icon && <Icon className="size-[18px] shrink-0" style={{ color: color ?? 'var(--text-2)' }} aria-hidden />}
          <span className="truncate">{children}</span>
        </h2>
        {hint && <p className="mt-0.5 text-xs text-text-3">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

export function Grid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('grid gap-4 md:grid-cols-2', className)}>{children}</div>;
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <h3 className="mt-2 mb-2 px-1 text-xs font-semibold tracking-wider text-text-3 uppercase">{children}</h3>;
}

// ───────────────────────────── Buttons ─────────────────────────────

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'md' | 'lg'; icon?: LucideIcon; full?: boolean };

export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button({ variant = 'secondary', size = 'md', icon: Icon, full, className, children, onClick, ...rest }, ref) {
  const v = {
    primary: 'bg-accent text-on-accent hover:brightness-105 font-semibold',
    secondary: 'bg-surface-2 text-text hover:bg-surface-3 border border-line',
    ghost: 'text-text-2 hover:text-text hover:bg-surface-2',
    danger: 'bg-[color-mix(in_srgb,var(--crit)_14%,transparent)] text-crit hover:bg-[color-mix(in_srgb,var(--crit)_22%,transparent)]',
  }[variant];
  const s = { sm: 'h-9 px-3 text-[13px] gap-1.5 rounded-xl', md: 'h-11 px-4 text-sm gap-2 rounded-xl', lg: 'h-12 px-5 text-[15px] gap-2 rounded-2xl' }[size];
  return (
    <button
      ref={ref}
      className={cx('inline-flex items-center justify-center whitespace-nowrap transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45', v, s, full && 'w-full', className)}
      onClick={(e) => {
        tap();
        onClick?.(e);
      }}
      {...rest}
    >
      {Icon && <Icon className={size === 'sm' ? 'size-4' : 'size-[18px]'} aria-hidden />}
      {children}
    </button>
  );
});

export function IconButton({ icon: Icon, label, onClick, className, ...rest }: { icon: LucideIcon; label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cx('inline-flex size-11 items-center justify-center rounded-xl text-text-2 transition hover:bg-surface-2 hover:text-text active:scale-95', className)}
      onClick={(e) => {
        tap();
        onClick?.(e);
      }}
      {...rest}
    >
      <Icon className="size-5" aria-hidden />
    </button>
  );
}

export function LinkRow({ icon: Icon, title, subtitle, to, right, color }: { icon?: LucideIcon; title: ReactNode; subtitle?: ReactNode; to: string; right?: ReactNode; color?: string }) {
  return (
    <button onClick={() => { tap(); navigate(to); }} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-surface-2">
      {Icon && (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-2" style={{ color: color ?? 'var(--text-2)' }}>
          <Icon className="size-5" aria-hidden />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">{title}</span>
        {subtitle && <span className="block truncate text-xs text-text-2">{subtitle}</span>}
      </span>
      {right}
      <ChevronRight className="size-4 shrink-0 text-text-3" aria-hidden />
    </button>
  );
}

// ───────────────────────────── Data display ─────────────────────────────

const PROV: Record<Provenance | 'missing', { label: string; cls: string; title: string }> = {
  measured: { label: 'Medido', cls: 'text-info bg-[color-mix(in_srgb,var(--info)_12%,transparent)]', title: 'Medição objetiva registrada por você' },
  self_reported: { label: 'Autorrelato', cls: 'text-sleep bg-[color-mix(in_srgb,var(--sleep)_12%,transparent)]', title: 'Percepção subjetiva informada por você' },
  estimated: { label: 'Estimativa', cls: 'text-warn bg-[color-mix(in_srgb,var(--warn)_12%,transparent)]', title: 'Calculado pelo app a partir de outros dados — não é medição' },
  device: { label: 'Dispositivo', cls: 'text-recovery bg-[color-mix(in_srgb,var(--recovery)_12%,transparent)]', title: 'Importado via Health Connect — estimativa do dispositivo, não medição clínica' },
  missing: { label: 'Sem dados', cls: 'text-text-3 bg-surface-2', title: 'Informação não registrada' },
};

export function ProvenanceBadge({ kind }: { kind: Provenance | 'missing' }) {
  const p = PROV[kind];
  return (
    <span title={p.title} className={cx('inline-flex h-5 items-center rounded-md px-1.5 text-[10.5px] font-semibold tracking-wide uppercase', p.cls)}>
      {p.label}
    </span>
  );
}

export function Badge({ children, tone = 'neutral', className }: { children: ReactNode; tone?: 'neutral' | 'accent' | 'good' | 'warn' | 'crit' | 'info' | 'sleep' | 'recovery'; className?: string }) {
  const t = {
    neutral: 'bg-surface-2 text-text-2',
    accent: 'bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent-ink',
    good: 'bg-[color-mix(in_srgb,var(--good)_14%,transparent)] text-good',
    warn: 'bg-[color-mix(in_srgb,var(--warn)_14%,transparent)] text-warn',
    crit: 'bg-[color-mix(in_srgb,var(--crit)_14%,transparent)] text-crit',
    info: 'bg-[color-mix(in_srgb,var(--info)_14%,transparent)] text-info',
    sleep: 'bg-[color-mix(in_srgb,var(--sleep)_14%,transparent)] text-sleep',
    recovery: 'bg-[color-mix(in_srgb,var(--recovery)_14%,transparent)] text-recovery',
  }[tone];
  return <span className={cx('inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-medium', t, className)}>{children}</span>;
}

export function Stat({ label, value, unit, sub, prov, className }: { label: ReactNode; value: ReactNode; unit?: string; sub?: ReactNode; prov?: Provenance | 'missing'; className?: string }) {
  return (
    <div className={cx('min-w-0', className)}>
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-text-2">
        <span>{label}</span>
        {prov && <ProvenanceBadge kind={prov} />}
      </div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className="tabular text-[22px] leading-none font-semibold tracking-[-0.02em]">{value}</span>
        {unit && <span className="text-xs text-text-2">{unit}</span>}
      </div>
      {sub && <div className="mt-1 text-xs text-text-3">{sub}</div>}
    </div>
  );
}

export function ProgressBar({ value, max, color = 'var(--accent)', label, height = 8, showOver = true }: { value: number; max: number; color?: string; label: string; height?: number; showOver?: boolean }) {
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  const over = showOver && max > 0 && value > max * 1.1;
  const reduce = useReducedMotion();
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={Math.round(max)} aria-valuenow={Math.round(value)} className="w-full overflow-hidden rounded-full bg-surface-3" style={{ height }}>
      <motion.div
        className="h-full rounded-full"
        style={{ background: over ? 'var(--warn)' : color }}
        initial={reduce ? false : { width: 0 }}
        animate={{ width: `${pct * 100}%` }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}

export function Ring({ value, max, size = 88, stroke = 8, color = 'var(--accent)', children, label }: { value: number | null; max: number; size?: number; stroke?: number; color?: string; children?: ReactNode; label: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = value == null ? 0 : Math.max(0, Math.min(1, value / max));
  const reduce = useReducedMotion();
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--surface-3)" strokeWidth={stroke} fill="none" />
        {value != null && (
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={c}
            initial={reduce ? false : { strokeDashoffset: c }}
            animate={{ strokeDashoffset: c * (1 - pct) }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

export function MacroBar({ label, value, target, color, unit = 'g' }: { label: string; value: number; target: number; color: string; unit?: string }) {
  const remaining = target - value;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between text-sm">
        <span className="flex items-center gap-2 font-medium">
          <span className="size-2.5 rounded-full" style={{ background: color }} aria-hidden />
          {label}
        </span>
        <span className="tabular text-text-2">
          <span className="font-semibold text-text">{Math.round(value)}</span> / {Math.round(target)} {unit}
        </span>
      </div>
      <ProgressBar value={value} max={target} color={color} label={`${label}: ${Math.round(value)} de ${Math.round(target)} ${unit}`} />
      <div className="mt-1 text-xs text-text-3">{remaining > 0 ? `Faltam ${Math.round(remaining)} ${unit}` : remaining < -target * 0.1 ? `${Math.round(-remaining)} ${unit} acima da meta` : 'Meta atingida'}</div>
    </div>
  );
}

export function Empty({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-8 text-center">
      <span className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-surface-2 text-text-3">
        <Icon className="size-6" aria-hidden />
      </span>
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 max-w-sm text-sm text-text-2">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Note({ children, tone = 'info', icon: Icon = Info }: { children: ReactNode; tone?: 'info' | 'warn' | 'crit'; icon?: LucideIcon }) {
  const c = { info: 'text-text-2 bg-surface-2', warn: 'text-warn bg-[color-mix(in_srgb,var(--warn)_10%,transparent)]', crit: 'text-crit bg-[color-mix(in_srgb,var(--crit)_10%,transparent)]' }[tone];
  return (
    <div className={cx('flex gap-2.5 rounded-xl px-3 py-2.5 text-[13px] leading-relaxed', c)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('skeleton rounded-xl', className)} aria-hidden />;
}

export function Disclosure({ summary, children, defaultOpen }: { summary: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="group rounded-xl border border-line bg-surface-2/40 [&_summary::-webkit-details-marker]:hidden" open={defaultOpen}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium">
        {summary}
        <ChevronRight className="size-4 text-text-3 transition group-open:rotate-90" aria-hidden />
      </summary>
      <div className="px-3 pb-3 text-sm text-text-2">{children}</div>
    </details>
  );
}

// ───────────────────────────── Forms ─────────────────────────────

export function Field({ label, hint, children, error }: { label: ReactNode; hint?: ReactNode; children: ReactNode; error?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-text-2">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-text-3">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-crit">{error}</span>}
    </label>
  );
}

export const inputCls = 'h-11 w-full rounded-xl border border-line bg-bg-2 px-3 text-[15px] text-text placeholder:text-text-3 focus:border-[var(--accent-ink)] focus:outline-none';

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function TextInput({ className, ...p }, ref) {
  return <input ref={ref} className={cx(inputCls, className)} {...p} />;
});

export function NumberInput({ value, onChange, step = 'any', min, max, unit, className, ...rest }: { value: number | '' | undefined; onChange: (v: number | '') => void; step?: number | 'any'; min?: number; max?: number; unit?: string; className?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [text, setText] = useState(value === '' || value == null ? '' : String(value).replace('.', ','));
  const last = useRef(value);
  useEffect(() => {
    if (value !== last.current) {
      setText(value === '' || value == null ? '' : String(value).replace('.', ','));
      last.current = value;
    }
  }, [value]);
  return (
    <div className={cx('relative', className)}>
      <input
        inputMode="decimal"
        className={cx(inputCls, 'tabular', unit && 'pr-12')}
        value={text}
        onChange={(e) => {
          const t = e.target.value.replace(/[^0-9,.-]/g, '');
          setText(t);
          const n = t === '' ? '' : Number(t.replace(',', '.'));
          if (n === '' || Number.isFinite(n)) {
            last.current = n as number | '';
            onChange(n as number | '');
          }
        }}
        min={min}
        max={max}
        step={step}
        {...rest}
      />
      {unit && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-text-3">{unit}</span>}
    </div>
  );
}

export function Select<T extends string>({ value, onChange, options, className, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; className?: string; label?: string }) {
  return (
    <select aria-label={label} className={cx(inputCls, 'appearance-none pr-8', className)} value={value} onChange={(e) => onChange(e.target.value as T)}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label, size = 'md' }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; label: string; size?: 'sm' | 'md' }) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex w-full rounded-xl border border-line bg-bg-2 p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={active}
            onClick={() => {
              tap();
              onChange(o.value);
            }}
            className={cx('relative flex-1 rounded-lg px-2 font-medium transition', size === 'sm' ? 'h-8 text-xs' : 'h-9 text-[13px]', active ? 'text-text' : 'text-text-2 hover:text-text')}
          >
            {active && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-lg bg-surface-3 shadow-sm" transition={{ type: 'spring', bounce: 0.15, duration: 0.35 }} />}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** 1–N rating scale with labelled ends; large touch targets. */
export function Scale({ value, onChange, min = 1, max = 5, low, high, label }: { value: number | undefined; onChange: (v: number) => void; min?: number; max?: number; low: string; high: string; label: string }) {
  const opts = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <fieldset>
      <legend className="mb-2 text-[14px] font-medium">{label}</legend>
      <div className="flex gap-1.5" role="radiogroup" aria-label={label}>
        {opts.map((o) => (
          <button
            key={o}
            role="radio"
            aria-checked={value === o}
            onClick={() => {
              tap();
              onChange(o);
            }}
            className={cx('tabular h-11 flex-1 rounded-xl border text-[15px] font-semibold transition active:scale-95', value === o ? 'border-transparent bg-accent text-on-accent' : 'border-line bg-bg-2 text-text-2 hover:text-text')}
          >
            {o}
          </button>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-text-3">
        <span>{low}</span>
        <span>{high}</span>
      </div>
    </fieldset>
  );
}

export function Toggle({ checked, onChange, label, description, ariaLabel }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode; ariaLabel?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-2">
      <span className="min-w-0">
        <span className="block text-[15px]">{label}</span>
        {description && <span className="block text-xs text-text-2">{description}</span>}
      </span>
      <button
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel ?? (typeof label === 'string' && label ? label : undefined)}
        onClick={(e) => {
          e.preventDefault();
          tap();
          onChange(!checked);
        }}
        className={cx('relative h-7 w-12 shrink-0 rounded-full transition', checked ? 'bg-accent' : 'bg-surface-3')}
      >
        <motion.span layout className={cx('absolute top-1 size-5 rounded-full shadow', checked ? 'right-1 bg-on-accent' : 'left-1 bg-text-2')} transition={{ type: 'spring', bounce: 0.2, duration: 0.25 }} />
      </button>
    </label>
  );
}

// ───────────────────────────── Sheet (native <dialog>) ─────────────────────────────

/** Bottom sheet on mobile, centred dialog on desktop. Native <dialog> gives focus trapping and Esc handling. */
export function Sheet({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onBack = () => onClose();
    window.addEventListener('hos:back', onBack);
    return () => window.removeEventListener('hos:back', onBack);
  }, [open, onClose]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cx(
        'm-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-3xl border border-line bg-surface p-0 text-text shadow-2xl backdrop:bg-black/50 md:m-auto md:rounded-3xl',
        wide ? 'md:max-w-3xl' : 'md:max-w-lg',
      )}
      aria-label={title}
    >
      {open && (
        <div className="flex max-h-[92dvh] flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <h2 className="truncate text-[17px] font-semibold">{title}</h2>
            <IconButton icon={X} label="Fechar" onClick={onClose} />
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-4">{children}</div>
          {footer && <div className="pb-safe border-t border-line bg-surface px-4 py-3">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}

// ───────────────────────────── Toasts ─────────────────────────────

type ToastMsg = { id: number; text: string; tone: 'good' | 'warn' | 'crit' | 'info'; action?: { label: string; run: () => void } };
const toastListeners = new Set<(t: ToastMsg) => void>();
let toastId = 0;
export function toast(text: string, tone: ToastMsg['tone'] = 'good', action?: ToastMsg['action']) {
  const t = { id: ++toastId, text, tone, action };
  toastListeners.forEach((l) => l(t));
}

export function Toaster() {
  const [items, setItems] = useState<ToastMsg[]>([]);
  useEffect(() => {
    const l = (t: ToastMsg) => {
      setItems((x) => [...x, t]);
      setTimeout(() => setItems((x) => x.filter((i) => i.id !== t.id)), t.action ? 5000 : 2800);
    };
    toastListeners.add(l);
    return () => void toastListeners.delete(l);
  }, []);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6">
      {items.map((t) => (
        <motion.div
          key={t.id}
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border border-line bg-surface-2 px-4 py-3 text-sm shadow-xl"
        >
          <span className={cx('size-2 shrink-0 rounded-full', { good: 'bg-good', warn: 'bg-warn', crit: 'bg-crit', info: 'bg-info' }[t.tone])} aria-hidden />
          <span>{t.text}</span>
          {t.action && (
            <button className="ml-2 font-semibold text-accent-ink" onClick={() => { t.action!.run(); setItems((x) => x.filter((i) => i.id !== t.id)); }}>
              {t.action.label}
            </button>
          )}
        </motion.div>
      ))}
    </div>
  );
}

export function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={() => {
        tap();
        onClick();
      }}
      aria-pressed={active}
      className={cx('h-9 shrink-0 rounded-full border px-3.5 text-[13px] font-medium transition', active ? 'border-transparent bg-text text-bg' : 'border-line bg-surface text-text-2 hover:text-text')}
    >
      {children}
    </button>
  );
}

export function fmt(n: number | null | undefined, d = 0) {
  if (n == null || !Number.isFinite(n)) return '—';
  return n.toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: d });
}

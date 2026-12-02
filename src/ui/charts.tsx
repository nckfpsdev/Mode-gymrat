import { useState, type ReactNode } from 'react';
import { Area, Bar, BarChart, CartesianGrid, ComposedChart, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Table2, LineChart as LineIcon } from 'lucide-react';
import { cx } from './kit';

/**
 * Chart conventions (see docs/METHODOLOGY.md → Visualização):
 * 2px lines, ≥8px active markers, recessive grid, single y-axis, tooltip on
 * hover/tap, legend for ≥2 series, text in text tokens, and an accessible
 * table view for every chart. Charts only render real, registered data.
 */

export interface Series {
  key: string;
  label: string;
  color: string;
  type?: 'line' | 'bar' | 'area';
  dashed?: boolean;
  dot?: boolean;
}

const axis = { stroke: 'var(--text-3)', fontSize: 11, tickLine: false, axisLine: false } as const;

function TooltipBox({ active, payload, label, series, fmtX, unit }: { active?: boolean; payload?: { dataKey: string; value: number }[]; label?: string | number; series: Series[]; fmtX: (x: string | number) => string; unit?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-surface-2 px-3 py-2 text-xs shadow-xl">
      <div className="mb-1 font-medium text-text">{fmtX(label ?? '')}</div>
      {payload.map((p) => {
        const s = series.find((x) => x.key === p.dataKey);
        if (!s || p.value == null) return null;
        return (
          <div key={p.dataKey} className="flex items-center gap-2 text-text-2">
            <span className="size-2 rounded-full" style={{ background: s.color }} aria-hidden />
            <span>{s.label}:</span>
            <span className="tabular font-semibold text-text">
              {Number(p.value).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}
              {unit ? ` ${unit}` : ''}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function TimeChart({
  data,
  x,
  series,
  height = 220,
  unit,
  fmtX = (v) => String(v),
  yDomain,
  refLines = [],
  band,
  title,
  description,
}: {
  data: Record<string, number | string | null>[];
  x: string;
  series: Series[];
  height?: number;
  unit?: string;
  fmtX?: (v: string | number) => string;
  yDomain?: [number | 'auto' | 'dataMin' | 'dataMax', number | 'auto' | 'dataMin' | 'dataMax'];
  refLines?: { y: number; label: string; color?: string }[];
  band?: { y1: number; y2: number; label: string };
  title: string;
  description: string;
}) {
  const [table, setTable] = useState(false);
  const isBar = series.every((s) => s.type === 'bar');
  return (
    <figure className="w-full" aria-label={title}>
      <figcaption className="sr-only">{description}</figcaption>
      <div className="mb-2 flex items-center justify-between gap-2">
        {series.length >= 2 ? (
          <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-text-2" aria-label="Legenda">
            {series.map((s) => (
              <li key={s.key} className="flex items-center gap-1.5">
                <span className={cx('inline-block h-0.5 w-4 rounded', s.dashed && 'border-t-2 border-dashed bg-transparent')} style={s.dashed ? { borderColor: s.color } : { background: s.color, height: s.type === 'bar' ? 8 : 2, width: s.type === 'bar' ? 8 : 16 }} aria-hidden />
                {s.label}
              </li>
            ))}
          </ul>
        ) : (
          <span />
        )}
        <button onClick={() => setTable((t) => !t)} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs text-text-2 hover:bg-surface-2 hover:text-text" aria-pressed={table}>
          {table ? <LineIcon className="size-3.5" aria-hidden /> : <Table2 className="size-3.5" aria-hidden />}
          {table ? 'Gráfico' : 'Tabela'}
        </button>
      </div>
      {table ? (
        <DataTable data={data} x={x} series={series} fmtX={fmtX} unit={unit} />
      ) : (
        <div style={{ height }} className="-ml-2">
          <ResponsiveContainer width="100%" height="100%">
            {isBar ? (
              <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="22%">
                <CartesianGrid vertical={false} stroke="var(--grid)" />
                <XAxis dataKey={x} {...axis} tickFormatter={fmtX} minTickGap={16} />
                <YAxis {...axis} width={40} domain={yDomain} />
                {band && <ReferenceArea y1={band.y1} y2={band.y2} fill="var(--accent)" fillOpacity={0.07} stroke="none" />}
                {refLines.map((r) => (
                  <ReferenceLine key={r.label} y={r.y} stroke={r.color ?? 'var(--text-3)'} strokeDasharray="4 4" label={{ value: r.label, position: 'insideTopRight', fill: 'var(--text-2)', fontSize: 10 }} />
                ))}
                <Tooltip cursor={{ fill: 'var(--surface-2)' }} content={<TooltipBox series={series} fmtX={fmtX} unit={unit} />} />
                {series.map((s) => (
                  <Bar key={s.key} dataKey={s.key} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={28} stackId={series.length > 1 ? 'a' : undefined} stroke="var(--surface)" strokeWidth={series.length > 1 ? 2 : 0} />
                ))}
              </BarChart>
            ) : (
              <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--grid)" />
                <XAxis dataKey={x} {...axis} tickFormatter={fmtX} minTickGap={16} />
                <YAxis {...axis} width={40} domain={yDomain ?? ['auto', 'auto']} />
                {band && <ReferenceArea y1={band.y1} y2={band.y2} fill="var(--accent)" fillOpacity={0.07} stroke="none" />}
                {refLines.map((r) => (
                  <ReferenceLine key={r.label} y={r.y} stroke={r.color ?? 'var(--text-3)'} strokeDasharray="4 4" label={{ value: r.label, position: 'insideTopRight', fill: 'var(--text-2)', fontSize: 10 }} />
                ))}
                <Tooltip cursor={{ stroke: 'var(--border-strong)', strokeWidth: 1 }} content={<TooltipBox series={series} fmtX={fmtX} unit={unit} />} />
                {series.map((s) =>
                  s.type === 'bar' ? (
                    <Bar key={s.key} dataKey={s.key} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={24} />
                  ) : s.type === 'area' ? (
                    <Area key={s.key} dataKey={s.key} stroke={s.color} strokeWidth={2} fill={s.color} fillOpacity={0.12} connectNulls dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--surface)' }} />
                  ) : (
                    <Line
                      key={s.key}
                      dataKey={s.key}
                      stroke={s.color}
                      strokeWidth={2}
                      strokeDasharray={s.dashed ? '5 4' : undefined}
                      dot={s.dot ? { r: 3, fill: s.color, stroke: 'var(--surface)', strokeWidth: 2 } : false}
                      activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--surface)' }}
                      connectNulls
                      isAnimationActive={false}
                    />
                  ),
                )}
              </ComposedChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </figure>
  );
}

export function DataTable({ data, x, series, fmtX, unit }: { data: Record<string, number | string | null>[]; x: string; series: Series[]; fmtX: (v: string | number) => string; unit?: string }) {
  return (
    <div className="max-h-72 overflow-auto rounded-xl border border-line">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-surface-2 text-xs text-text-2">
          <tr>
            <th className="px-3 py-2 text-left font-medium">Data</th>
            {series.map((s) => (
              <th key={s.key} className="px-3 py-2 text-right font-medium">
                {s.label}
                {unit ? ` (${unit})` : ''}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="tabular">
          {[...data].reverse().map((row, i) => (
            <tr key={i} className="border-t border-line">
              <td className="px-3 py-1.5">{fmtX(row[x] as string)}</td>
              {series.map((s) => (
                <td key={s.key} className="px-3 py-1.5 text-right">
                  {row[s.key] == null ? '—' : Number(row[s.key]).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Minimal sparkline for stat tiles (no axes; value conveyed in text next to it). */
export function Spark({ values, color = 'var(--text-2)', height = 28, width = 96 }: { values: number[]; color?: string; height?: number; width?: number }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * width},${height - 2 - ((v - min) / span) * (height - 4)}`).join(' ');
  return (
    <svg width={width} height={height} aria-hidden className="overflow-visible">
      <polyline points={pts} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ChartEmpty({ children }: { children: ReactNode }) {
  return <div className="flex h-16 items-center justify-center rounded-xl border border-dashed border-line px-4 text-center text-xs text-text-3">{children}</div>;
}

import { Droplets, Trash2 } from 'lucide-react';
import { useCtx } from '@/state/actions';
import { store } from '@/state/store';
import { hydrationTarget, dayPlan } from '@/domain/insights';
import { clockTime, fmtDay, lastNDays, weekdayName } from '@/domain/time';
import { Card, CardTitle, IconButton, Note, Page } from '@/ui/kit';
import { TimeChart } from '@/ui/charts';
import { WaterQuick } from './WaterQuick';

export default function Hydration() {
  const c = useCtx();
  const days = lastNDays(c.today, 14);
  const data = days.map((d) => {
    const ml = c.s.hydration.filter((h) => h.date === d).reduce((a, h) => a + h.ml, 0);
    return { day: d, ml: ml || null };
  });
  const tracked = data.filter((d) => d.ml != null);
  const week = lastNDays(c.today, 7);
  const met = week.filter((d) => c.s.hydration.filter((h) => h.date === d).reduce((a, h) => a + h.ml, 0) >= hydrationTarget(c, d).min).length;
  const todayLogs = c.s.hydration.filter((h) => h.date === c.today).sort((a, b) => b.at.localeCompare(a.at));
  const t = hydrationTarget(c, c.today);
  return (
    <Page title="Hidratação" subtitle={`Meta de hoje: ${t.min.toLocaleString('pt-BR')}–${t.max.toLocaleString('pt-BR')} ml${dayPlan(c.today).kind === 'training' ? ' (inclui +' + c.prefs.hydrationTrainingExtraMl + ' ml de dia de treino)' : ''}`} back="/mais">
      <Card><WaterQuick /></Card>
      <Card>
        <CardTitle icon={Droplets} color="var(--info)">Registros de hoje</CardTitle>
        {todayLogs.length === 0 ? <p className="text-sm text-text-2">Nenhum registro hoje.</p> : (
          <ul className="divide-y divide-line">
            {todayLogs.map((h) => (
              <li key={h.id} className="tabular flex items-center justify-between py-1.5 text-sm">
                <span>{clockTime(h.at, c.tz)} · {h.ml} ml{h.kind !== 'water' ? ` (${h.kind === 'electrolyte' ? 'eletrólitos' : 'outro'})` : ''}</span>
                <IconButton icon={Trash2} label="Remover registro" onClick={() => store.remove('hydration', h.id)} />
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <CardTitle hint={`Meta atingida em ${met} dos últimos 7 dias`}>Últimos 14 dias</CardTitle>
        <TimeChart title="Hidratação diária" description="Água registrada por dia nos últimos 14 dias" data={data} x="day" series={[{ key: 'ml', label: 'Água', color: 'var(--info)', type: 'bar' }]} unit="ml" fmtX={(v) => `${weekdayName(String(v), true)} ${fmtDay(String(v)).split(' ')[0]}`} band={{ y1: c.prefs.hydrationMinMl, y2: c.prefs.hydrationMaxMl, label: 'Meta' }} height={200} />
        <p className="mt-2 text-xs text-text-3">{tracked.length} de 14 dias com registro. Dias sem registro aparecem vazios.</p>
      </Card>
      <Note>A necessidade de água varia com clima, sudorese e duração do treino (ACSM 2007). Alimentos também fornecem água. Não é necessário — nem seguro — forçar grandes volumes; a meta não aumenta automaticamente com o peso. Em Fortaleza, dias quentes e treinos longos podem justificar mais líquido e eletrólitos.</Note>
    </Page>
  );
}

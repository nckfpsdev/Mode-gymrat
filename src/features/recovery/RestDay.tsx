import { Check, Footprints, Utensils, Droplets, FlaskConical, Moon, Brain, ClipboardCheck, Sofa } from 'lucide-react';
import { useCtx, actions } from '@/state/actions';
import { checklist, dayPlan, hydrationTarget } from '@/domain/insights';
import { addDays, fmtDay, weekdayName } from '@/domain/time';
import { navigate } from '@/app/router';
import { Button, Card, CardTitle, Note, Page } from '@/ui/kit';

export default function RestDay() {
  const c = useCtx();
  const next = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(c.today, i)).filter((d) => dayPlan(d).kind !== 'training').slice(0, 3);
  const today = dayPlan(c.today);
  const done = checklist(c).find((i) => i.key === 'workout');
  const ht = hydrationTarget(c, c.today);
  const plans: Record<string, { move: string; extra: string }> = {
    recovery: { move: 'Opcional: caminhada leve de 20–30 min ou mobilidade suave.', extra: 'Dia entre treinos — evite atividades intensas para chegar bem ao Upper B.' },
    active_recovery: { move: 'Opcional: atividade leve e prazerosa (caminhada, bicicleta leve, 20–40 min, esforço ≤ 4/10).', extra: 'Recuperação ativa não é treino extra.' },
    rest: { move: 'Descanso genuíno. Movimento do dia a dia é suficiente.', extra: 'Bom dia para preparar a semana: refeições, horários de sono.' },
  };
  const p = plans[today.kind] ?? plans.recovery;
  const items = [
    { icon: Footprints, title: 'Movimento', text: today.kind === 'training' ? 'Hoje é dia de treino.' : p.move },
    { icon: Utensils, title: 'Nutrição', text: `Mantenha a meta de proteína (${c.plan?.proteinG ?? '—'} g) e energia do plano. Recuperação também exige comida.` },
    { icon: Droplets, title: 'Hidratação', text: `${ht.min.toLocaleString('pt-BR')}–${ht.max.toLocaleString('pt-BR')} ml ao longo do dia.` },
    { icon: FlaskConical, title: 'Suplementação', text: 'Creatina também nos dias de descanso, no mesmo horário.' },
    { icon: Moon, title: 'Preparação do sono', text: `Rotina noturna a partir das ${c.prefs.routine.find((r) => r.kind === 'evening' && r.id === 'dim')?.time ?? '20:30'}; deitar às ${c.prefs.sleep.bedtime}.` },
    { icon: Brain, title: 'Estresse', text: '10 min de respiração lenta ou leitura; tempo ao ar livre.' },
    { icon: ClipboardCheck, title: 'Check-in', text: 'Registre como acordou — ajuda a ver se o descanso está funcionando.' },
    { icon: Sofa, title: 'Descanso real', text: p.extra },
  ];
  return (
    <Page title="Dia de recuperação" subtitle={`${today.label} · ${weekdayName(c.today)}`} back="/recuperacao">
      <Card tone="recovery">
        <CardTitle>Plano de hoje</CardTitle>
        <ul className="space-y-3">
          {items.map((i) => (
            <li key={i.title} className="flex gap-3"><i.icon className="mt-0.5 size-5 shrink-0 text-recovery" aria-hidden /><div><p className="text-sm font-semibold">{i.title}</p><p className="text-sm text-text-2">{i.text}</p></div></li>
          ))}
        </ul>
        {today.kind !== 'training' && (
          <Button className="mt-4" variant={done?.done ? 'secondary' : 'primary'} icon={Check} onClick={() => actions.setChecklist(c.today, 'workout', !done?.done)}>{done?.done ? 'Dia de recuperação cumprido ✓' : 'Marcar dia de recuperação como cumprido'}</Button>
        )}
      </Card>
      <Card>
        <CardTitle>Próximos dias de recuperação</CardTitle>
        <ul className="space-y-1 text-sm">{next.map((d) => <li key={d} className="flex justify-between"><span className="capitalize">{weekdayName(d)}, {fmtDay(d)}</span><span className="text-text-2">{dayPlan(d).label}</span></li>)}</ul>
      </Card>
      <Note>Não é necessário fazer exercício intenso em todos os dias de recuperação. <button className="underline" onClick={() => navigate('/recuperacao/protocolos')}>Ver estratégias de recuperação</button>.</Note>
    </Page>
  );
}

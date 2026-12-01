import { useState } from 'react';
import { Droplets, Undo2 } from 'lucide-react';
import { useCtx, actions } from '@/state/actions';
import { hydrationTarget } from '@/domain/insights';
import { store } from '@/state/store';
import { Button, CardTitle, NumberInput, ProgressBar, toast } from '@/ui/kit';
import { navigate } from '@/app/router';

export function WaterQuick({ date }: { date?: string }) {
  const c = useCtx();
  const day = date ?? c.today;
  const total = c.s.hydration.filter((h) => h.date === day).reduce((a, h) => a + h.ml, 0);
  const t = hydrationTarget(c, day);
  const [custom, setCustom] = useState<number | ''>('');
  const add = async (ml: number) => {
    const h = await actions.addWater(ml, day);
    toast(`+${ml} ml registrados`, 'good', { label: 'Desfazer', run: () => store.remove('hydration', h.id) });
  };
  return (
    <div>
      <CardTitle icon={Droplets} color="var(--info)" action={<Button size="sm" variant="ghost" onClick={() => navigate('/hidratacao')}>Histórico</Button>}>Hidratação</CardTitle>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="tabular text-2xl font-semibold tracking-[-0.02em]">{total.toLocaleString('pt-BR')} <span className="text-sm font-normal text-text-2">ml</span></span>
        <span className="text-xs text-text-2">meta {t.min.toLocaleString('pt-BR')}–{t.max.toLocaleString('pt-BR')} ml</span>
      </div>
      <ProgressBar value={total} max={t.min} color="var(--info)" label={`Hidratação: ${total} de ${t.min} ml`} showOver={false} />
      <div className="mt-3 grid grid-cols-4 gap-2">
        {[200, 300, 500, 750].map((ml) => (
          <Button key={ml} size="sm" onClick={() => add(ml)}>+{ml}</Button>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <NumberInput value={custom} onChange={setCustom} unit="ml" placeholder="Outra quantidade" className="flex-1" aria-label="Quantidade personalizada em ml" />
        <Button size="md" disabled={!custom || custom <= 0 || custom > 3000} onClick={() => { add(custom as number); setCustom(''); }}>Adicionar</Button>
      </div>
      {total > t.max + 1000 && <p className="mt-2 flex items-center gap-1 text-xs text-warn"><Undo2 className="size-3.5" />Volume bem acima da meta. Não é necessário forçar a ingestão de água.</p>}
    </div>
  );
}

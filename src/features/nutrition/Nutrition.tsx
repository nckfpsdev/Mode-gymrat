import { useMemo, useState } from 'react';
import { BookmarkPlus, CalendarDays, ChevronLeft, ChevronRight, Copy, Camera, Microscope, Plus, Sparkles, Trash2, Utensils, Apple, CalendarRange } from 'lucide-react';
import { useCtx, actions } from '@/state/actions';
import { store } from '@/state/store';
import { dayIntake, foodDiversity, round } from '@/domain/nutrition';
import { addDays, fmtDay, lastNDays, newId, weekdayName } from '@/domain/time';
import type { FoodLog } from '@/domain/schemas';
import { fileToDataUrl } from '@/lib/image';
import { navigate } from '@/app/router';
import { Badge, Button, Card, CardTitle, Empty, Field, IconButton, LinkRow, MacroBar, NumberInput, Page, ProgressBar, Ring, Select, Sheet, TextInput, fmt, toast } from '@/ui/kit';
import { TimeChart } from '@/ui/charts';
import { FoodPicker } from './FoodPicker';

export default function Nutrition() {
  const c = useCtx();
  const [date, setDate] = useState(c.today);
  const [picker, setPicker] = useState<string | null>(null);
  const [edit, setEdit] = useState<FoodLog | null>(null);
  const [saveMeal, setSaveMeal] = useState<string | null>(null);
  const logs = c.s.foodLogs.filter((l) => l.date === date);
  const intakes = c.s.supplementIntakes.filter((i) => i.date === date);
  const d = useMemo(() => dayIntake(logs, intakes), [logs, intakes]);
  const plan = c.plan;

  const week = lastNDays(date, 7).map((day) => {
    const ls = c.s.foodLogs.filter((l) => l.date === day);
    const t = dayIntake(ls, c.s.supplementIntakes.filter((i) => i.date === day)).total;
    return { day, kcal: ls.length ? round(t.energy_kcal ?? 0, 0) : null, protein: ls.length ? round(t.protein_g ?? 0, 0) : null };
  });
  const loggedDays = week.filter((w) => w.kcal != null);
  const avg = (k: 'kcal' | 'protein') => (loggedDays.length ? loggedDays.reduce((a, w) => a + (w[k] ?? 0), 0) / loggedDays.length : null);
  const days30 = lastNDays(date, 30).filter((day) => c.s.foodLogs.some((l) => l.date === day));
  const avg30 = days30.length ? days30.reduce((a, day) => a + (dayIntake(c.s.foodLogs.filter((l) => l.date === day)).total.energy_kcal ?? 0), 0) / days30.length : null;
  const diversity = foodDiversity(c.s.foodLogs.filter((l) => l.date > addDays(date, -7) && l.date <= date));

  return (
    <Page
      title="Nutrição"
      subtitle="Diário alimentar com dados da TACO e rótulos verificados"
      actions={<IconButton icon={CalendarRange} label="Planejamento de refeições" onClick={() => navigate('/nutricao/plano')} />}
    >
      <div className="flex items-center justify-between rounded-2xl border border-line bg-surface px-2 py-1.5">
        <IconButton icon={ChevronLeft} label="Dia anterior" onClick={() => setDate(addDays(date, -1))} />
        <div className="text-center">
          <p className="text-[15px] font-semibold capitalize">{date === c.today ? 'Hoje' : weekdayName(date)}</p>
          <p className="text-xs text-text-2">{fmtDay(date, { year: true })}</p>
        </div>
        <IconButton icon={ChevronRight} label="Próximo dia" onClick={() => setDate(addDays(date, 1))} disabled={date >= c.today} />
      </div>

      {plan && (
        <Card>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <Ring value={d.total.energy_kcal ?? 0} max={plan.kcal} size={128} stroke={11} label={`${Math.round(d.total.energy_kcal ?? 0)} de ${plan.kcal} kcal`}>
              <span className="tabular text-2xl font-semibold">{fmt(d.total.energy_kcal ?? 0)}</span>
              <span className="text-[11px] text-text-2">de {fmt(plan.kcal)} kcal</span>
              <span className="mt-0.5 text-[11px] text-text-3">{plan.kcal - (d.total.energy_kcal ?? 0) > 0 ? `faltam ${fmt(plan.kcal - (d.total.energy_kcal ?? 0))}` : 'meta atingida'}</span>
            </Ring>
            <div className="flex-1 space-y-3">
              <MacroBar label="Proteína" value={d.total.protein_g ?? 0} target={plan.proteinG} color="var(--protein)" />
              <MacroBar label="Carboidratos" value={d.total.carbs_g ?? 0} target={plan.carbsG} color="var(--carbs)" />
              <MacroBar label="Gorduras" value={d.total.fat_g ?? 0} target={plan.fatG} color="var(--fat)" />
              <div>
                <div className="mb-1.5 flex justify-between text-sm"><span className="font-medium">Fibras</span><span className="tabular text-text-2">{fmt(d.total.fiber_g ?? 0)} / {plan.fiberMinG}–{plan.fiberMaxG} g</span></div>
                <ProgressBar value={d.total.fiber_g ?? 0} max={plan.fiberMinG} color="var(--text-2)" label="Fibras" showOver={false} />
                {d.food.items > 0 && (d.food.completeness.fiber_g ?? 1) < 0.95 && <p className="mt-1 text-xs text-text-3">Dados de fibra disponíveis para {Math.round((d.food.completeness.fiber_g ?? 0) * 100)}% do registrado.</p>}
              </div>
            </div>
          </div>
          {Object.keys(d.supplements).some((k) => ['energy_kcal', 'protein_g', 'carbs_g', 'fat_g'].includes(k)) && (
            <p className="mt-3 text-xs text-text-2">Inclui suplementos: {fmt(d.supplements.protein_g ?? 0)} g de proteína, {fmt(d.supplements.energy_kcal ?? 0)} kcal.</p>
          )}
        </Card>
      )}

      {c.prefs.meals.map((m) => {
        const ml = logs.filter((l) => l.mealId === m.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        const t = d.byMeal[m.id];
        return (
          <Card key={m.id} className="!p-0">
            <div className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-2">
              <div>
                <h2 className="text-[15px] font-semibold">{m.label}</h2>
                <p className="tabular text-xs text-text-2">{m.time}{t ? ` · ${fmt(t.values.energy_kcal ?? 0)} kcal · ${fmt(t.values.protein_g ?? 0)} g P` : ''}</p>
              </div>
              <div className="flex items-center">
                {ml.length > 0 && <IconButton icon={BookmarkPlus} label={`Salvar ${m.label} como refeição`} onClick={() => setSaveMeal(m.id)} />}
                <IconButton
                  icon={Copy}
                  label={`Copiar ${m.label} do dia anterior`}
                  onClick={async () => {
                    const n = await actions.copyMeal(addDays(date, -1), m.id, date, m.id);
                    toast(n ? `${n} item(ns) copiados de ontem` : 'Nada registrado nesta refeição ontem', n ? 'good' : 'info');
                  }}
                />
                <Button size="sm" icon={Plus} onClick={() => setPicker(m.id)}>Adicionar</Button>
              </div>
            </div>
            {ml.length > 0 && (
              <ul className="divide-y divide-line border-t border-line">
                {ml.map((l) => {
                  const f = l.amount / l.snapshot.per;
                  return (
                    <li key={l.id}>
                      <button onClick={() => setEdit(l)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-surface-2">
                        {l.photoDataUrl && <img src={l.photoDataUrl} alt="" className="size-9 rounded-lg object-cover" />}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm">{l.snapshot.name}</p>
                          <p className="tabular text-xs text-text-2">{l.portionLabel ? `${l.portionLabel} · ` : ''}{fmt(l.amount)} {l.snapshot.unit}{l.snapshot.state === 'raw' ? ' (cru)' : ''}</p>
                        </div>
                        <div className="tabular text-right text-xs">
                          <p className="font-medium text-text">{fmt((l.snapshot.nutrients.energy_kcal ?? 0) * f)} kcal</p>
                          <p className="text-text-2">{fmt((l.snapshot.nutrients.protein_g ?? 0) * f, 1)} g P</p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        );
      })}

      <Card>
        <CardTitle icon={CalendarDays} hint="Dias sem registro não entram na média (não contam como zero)">Últimos 7 dias</CardTitle>
        <div className="mb-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div><p className="text-xs text-text-2">Energia média (7d)</p><p className="tabular text-xl font-semibold">{fmt(avg('kcal'))} <span className="text-xs font-normal text-text-2">kcal</span></p></div>
          <div><p className="text-xs text-text-2">Proteína média (7d)</p><p className="tabular text-xl font-semibold">{fmt(avg('protein'))} <span className="text-xs font-normal text-text-2">g</span></p></div>
          <div><p className="text-xs text-text-2">Energia média (30d)</p><p className="tabular text-xl font-semibold">{fmt(avg30)} <span className="text-xs font-normal text-text-2">kcal</span></p></div>
          <div><p className="text-xs text-text-2">Diversidade (7d)</p><p className="tabular text-xl font-semibold">{diversity} <span className="text-xs font-normal text-text-2">alimentos</span></p></div>
        </div>
        {loggedDays.length ? (
          <TimeChart
            title="Energia diária"
            description="Energia consumida por dia nos últimos 7 dias com a meta como linha de referência"
            data={week.map((w) => ({ day: w.day, kcal: w.kcal }))}
            x="day"
            series={[{ key: 'kcal', label: 'Energia', color: 'var(--accent)', type: 'bar' }]}
            unit="kcal"
            fmtX={(v) => weekdayName(String(v), true)}
            refLines={plan ? [{ y: plan.kcal, label: `Meta ${plan.kcal}` }] : []}
            height={180}
          />
        ) : (
          <Empty icon={Utensils} title="Sem registros nos últimos 7 dias" />
        )}
        <p className="mt-2 text-xs text-text-2">Consistência: {loggedDays.length} de 7 dias com registro.</p>
      </Card>

      <Card className="!p-2">
        <LinkRow icon={Microscope} color="var(--recovery)" title="Micronutrientes e Mapa nutricional" subtitle="Vitaminas, minerais e lacunas recorrentes" to="/nutricao/micros" />
        <LinkRow icon={Sparkles} color="var(--accent-ink)" title="Nutrição Adaptativa" subtitle="Metas, tendências e propostas de ajuste" to="/nutricao/adaptativa" />
        <LinkRow icon={Apple} color="var(--carbs)" title="Meus alimentos, receitas e refeições" subtitle="Cadastros manuais, rótulos e receitas" to="/nutricao/alimentos" />
        <LinkRow icon={CalendarRange} color="var(--protein)" title="Planejamento de refeições" subtitle="Estrutura do dia e exemplo calculado com a TACO" to="/nutricao/plano" />
      </Card>

      {picker && <FoodPicker open={!!picker} onClose={() => setPicker(null)} date={date} mealId={picker} />}
      <EditLog log={edit} onClose={() => setEdit(null)} meals={c.prefs.meals} />
      <SaveMealSheet mealId={saveMeal} logs={logs} onClose={() => setSaveMeal(null)} />
    </Page>
  );
}

function EditLog({ log, onClose, meals }: { log: FoodLog | null; onClose: () => void; meals: { id: string; label: string }[] }) {
  const [amount, setAmount] = useState<number | ''>('');
  const [meal, setMeal] = useState('');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<string | undefined>();
  const [lastId, setLastId] = useState<string | null>(null);
  if (log && log.id !== lastId) {
    setLastId(log.id);
    setAmount(log.amount);
    setMeal(log.mealId);
    setNote(log.note ?? '');
    setPhoto(log.photoDataUrl);
  }
  if (!log) return null;
  const f = typeof amount === 'number' ? amount / log.snapshot.per : 0;
  return (
    <Sheet open={!!log} onClose={onClose} title="Editar registro" footer={
      <div className="flex gap-2">
        <Button variant="danger" icon={Trash2} onClick={async () => { await actions.removeFoodLog(log.id); toast('Removido', 'info', { label: 'Desfazer', run: () => store.upsert('foodLogs', log) }); onClose(); }}>Remover</Button>
        <Button variant="primary" full disabled={!(typeof amount === 'number' && amount > 0)} onClick={async () => { await actions.updateFoodLog(log, { amount: amount as number, mealId: meal, note: note || undefined, photoDataUrl: photo, portionLabel: amount === log.amount ? log.portionLabel : undefined }); onClose(); }}>Salvar</Button>
      </div>
    }>
      <p className="mb-1 font-semibold">{log.snapshot.name}</p>
      <p className="mb-4 flex gap-1.5 text-xs text-text-2"><Badge tone="info">{log.snapshot.source.toUpperCase()}</Badge> Valores preservados do momento do registro.</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Quantidade (${log.snapshot.unit})`}><NumberInput value={amount} onChange={setAmount} unit={log.snapshot.unit} /></Field>
        <Field label="Refeição"><Select label="Refeição" value={meal} onChange={setMeal} options={meals.map((m) => ({ value: m.id, label: m.label }))} /></Field>
      </div>
      <p className="tabular mt-3 text-sm text-text-2">{fmt((log.snapshot.nutrients.energy_kcal ?? 0) * f)} kcal · {fmt((log.snapshot.nutrients.protein_g ?? 0) * f, 1)} g P · {fmt((log.snapshot.nutrients.carbs_g ?? 0) * f, 1)} g C · {fmt((log.snapshot.nutrients.fat_g ?? 0) * f, 1)} g G</p>
      <Field label="Observação"><TextInput value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <div className="mt-3 flex items-center gap-3">
        {photo && <img src={photo} alt="Foto do registro" className="size-20 rounded-xl object-cover" />}
        <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface-2 px-4 text-sm">
          <Camera className="size-4" aria-hidden /> {photo ? 'Trocar foto' : 'Anexar foto (opcional)'}
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPhoto(await fileToDataUrl(f, 720)); }} />
        </label>
        {photo && <Button size="sm" variant="ghost" onClick={() => setPhoto(undefined)}>Remover foto</Button>}
      </div>
    </Sheet>
  );
}

function SaveMealSheet({ mealId, logs, onClose }: { mealId: string | null; logs: FoodLog[]; onClose: () => void }) {
  const [name, setName] = useState('');
  const items = logs.filter((l) => l.mealId === mealId);
  return (
    <Sheet open={!!mealId} onClose={onClose} title="Salvar refeição">
      <Field label="Nome"><TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Café da manhã padrão" /></Field>
      <ul className="mt-3 space-y-1 text-sm text-text-2">{items.map((l) => <li key={l.id}>• {l.snapshot.name} — {fmt(l.amount)} {l.snapshot.unit}</li>)}</ul>
      <Button className="mt-4" variant="primary" full disabled={!name.trim()} onClick={async () => {
        await store.upsert('savedMeals', { id: newId('meal'), name: name.trim(), items: items.map((l) => ({ foodId: l.foodId, amount: l.amount })), createdAt: new Date().toISOString() });
        toast('Refeição salva');
        setName('');
        onClose();
      }}>Salvar</Button>
    </Sheet>
  );
}

import { useEffect, useState } from 'react';
import { Bell, Database, Download, HeartPulse, Lock, Palette, RefreshCw, Target, Trash2, Upload, User } from 'lucide-react';
import { useCtx, actions } from '@/state/actions';
import { store } from '@/state/store';
import { ACTIVITY_FACTORS } from '@/domain/metabolic';
import type { ActivityLevel, Reminder, UserProfile } from '@/domain/schemas';
import { saveTextFile } from '@/lib/files';
import { notificationPermission, requestNotificationPermission, sendTestNotification, inQuietHours } from '@/native/notifications';
import { hcAvailability, hcGranted, hcOpenSettings, hcRequest, hcSync, HC_TYPES, type HCType } from '@/native/healthconnect';
import { isNative } from '@/native/platform';
import { MUSCLES } from '@/domain/training';
import { Badge, Button, Card, CardTitle, Field, Note, NumberInput, Page, Segmented, Select, TextInput, Toggle, fmt, toast } from '@/ui/kit';

type Tab = 'profile' | 'goals' | 'reminders' | 'integrations' | 'data' | 'appearance';

export default function Settings() {
  const [tab, setTab] = useState<Tab>('profile');
  return (
    <Page title="Configurações" back="/mais">
      <div className="scrollbar-none -mx-4 overflow-x-auto px-4">
        <div className="min-w-[640px]">
          <Segmented label="Seção" value={tab} onChange={setTab} options={[{ value: 'profile', label: 'Perfil' }, { value: 'goals', label: 'Metas' }, { value: 'reminders', label: 'Lembretes' }, { value: 'integrations', label: 'Integrações' }, { value: 'data', label: 'Dados' }, { value: 'appearance', label: 'Aparência' }]} />
        </div>
      </div>
      {tab === 'profile' && <ProfileSection />}
      {tab === 'goals' && <GoalsSection />}
      {tab === 'reminders' && <RemindersSection />}
      {tab === 'integrations' && <IntegrationsSection />}
      {tab === 'data' && <DataSection />}
      {tab === 'appearance' && <AppearanceSection />}
    </Page>
  );
}

function useDraft<T extends object>(initial: T) {
  const [d, setD] = useState<T>(initial);
  const set = <K extends keyof T>(k: K) => (v: T[K]) => setD((p) => ({ ...p, [k]: v }));
  return [d, set, setD] as const;
}

function ProfileSection() {
  const c = useCtx();
  const [d, set] = useDraft<UserProfile>(c.profile);
  const num = (k: 'age' | 'heightCm') => (v: number | '') => typeof v === 'number' && set(k)(v);
  return (
    <>
      <Card className="space-y-3">
        <CardTitle icon={User}>Perfil</CardTitle>
        <Field label="Nome (opcional)"><TextInput value={d.name} onChange={(e) => set('name')(e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Idade"><NumberInput value={d.age} onChange={num('age')} unit="anos" /></Field>
          <Field label="Altura"><NumberInput value={d.heightCm} onChange={num('heightCm')} unit="cm" /></Field>
          <Field label="Sexo biológico" hint="Usado na equação de Mifflin-St Jeor"><Select label="Sexo" value={d.sex} onChange={set('sex')} options={[{ value: 'male', label: 'Masculino' }, { value: 'female', label: 'Feminino' }]} /></Field>
          <Field label="Peso inicial (linha de base)" hint="O peso atual vem das pesagens"><NumberInput value={d.baselineWeightKg} onChange={(v) => typeof v === 'number' && set('baselineWeightKg')(v)} unit="kg" /></Field>
          <Field label="Fuso horário"><TextInput value={d.timezone} onChange={(e) => set('timezone')(e.target.value)} /></Field>
          <Field label="Moeda"><TextInput value={d.currency} onChange={(e) => set('currency')(e.target.value)} /></Field>
        </div>
        <Field label="Objetivo principal"><TextInput value={d.primaryGoal} onChange={(e) => set('primaryGoal')(e.target.value)} /></Field>
        <Field label="Objetivo secundário"><TextInput value={d.secondaryGoal} onChange={(e) => set('secondaryGoal')(e.target.value)} /></Field>
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-text-2">Músculos prioritários</p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(MUSCLES) as (keyof typeof MUSCLES)[]).map((m) => {
              const on = d.priorityMuscles.includes(m);
              return <button key={m} aria-pressed={on} onClick={() => set('priorityMuscles')(on ? d.priorityMuscles.filter((x) => x !== m) : [...d.priorityMuscles, m])} className={`h-9 rounded-full border px-3 text-xs ${on ? 'border-transparent bg-accent text-on-accent' : 'border-line text-text-2'}`}>{MUSCLES[m]}</button>;
            })}
          </div>
        </div>
      </Card>
      <Card className="space-y-3">
        <CardTitle icon={Lock} hint="Opcional · armazenado apenas neste dispositivo">Saúde e restrições</CardTitle>
        <Field label="Alergias e intolerâncias"><TextInput value={d.allergies} onChange={(e) => set('allergies')(e.target.value)} placeholder="Ex.: lactose" /></Field>
        <Field label="Condições médicas relevantes"><TextInput value={d.conditions} onChange={(e) => set('conditions')(e.target.value)} placeholder="Ex.: doença renal, hipertensão" /></Field>
        <Field label="Medicamentos em uso"><TextInput value={d.medications} onChange={(e) => set('medications')(e.target.value)} /></Field>
        <Field label="Restrições profissionais"><TextInput value={d.professionalRestrictions} onChange={(e) => set('professionalRestrictions')(e.target.value)} placeholder="Ex.: orientação do nutricionista" /></Field>
        <Note>Essas informações influenciam alertas do Supplement Lab (ex.: condição renal → creatina requer avaliação). O app NÃO possui base validada de interações medicamentosas.</Note>
      </Card>
      <Button variant="primary" full onClick={async () => { await actions.updateProfile(d); toast('Perfil salvo'); }}>Salvar perfil</Button>
    </>
  );
}

function GoalsSection() {
  const c = useCtx();
  const [p, setP] = useDraft<UserProfile>(c.profile);
  const [prefs, setPrefsDraft] = useState(c.prefs);
  const sp = (patch: Partial<typeof prefs>) => setPrefsDraft((x) => ({ ...x, ...patch }));
  const sleep = (patch: Partial<typeof prefs.sleep>) => sp({ sleep: { ...prefs.sleep, ...patch } });
  return (
    <>
      <Card className="space-y-3">
        <CardTitle icon={Target}>Peso e atividade</CardTitle>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Meta de peso"><NumberInput value={p.goalWeightKg} onChange={(v) => typeof v === 'number' && setP('goalWeightKg')(v)} unit="kg" /></Field>
          <Field label="Treinos por semana"><NumberInput value={p.trainingDaysPerWeek} onChange={(v) => typeof v === 'number' && setP('trainingDaysPerWeek')(v)} /></Field>
          <Field label="Ganho mínimo (% peso/sem)"><NumberInput value={p.goalRateMinPct} onChange={(v) => typeof v === 'number' && setP('goalRateMinPct')(v)} unit="%" /></Field>
          <Field label="Ganho máximo (% peso/sem)"><NumberInput value={p.goalRateMaxPct} onChange={(v) => typeof v === 'number' && setP('goalRateMaxPct')(v)} unit="%" /></Field>
        </div>
        <Field label="Nível de atividade (estimativa do GET)"><Select label="Atividade" value={p.activityLevel} onChange={(v) => setP('activityLevel')(v as ActivityLevel)} options={(Object.keys(ACTIVITY_FACTORS) as ActivityLevel[]).map((k) => ({ value: k, label: `${ACTIVITY_FACTORS[k].label} (×${ACTIVITY_FACTORS[k].factor}) — ${ACTIVITY_FACTORS[k].description}` }))} /></Field>
        <p className="text-xs text-text-3">As metas nutricionais não mudam aqui. Use Nutrição Adaptativa para simular e aprovar um novo plano.</p>
      </Card>
      <Card className="space-y-3">
        <CardTitle>Sono</CardTitle>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Duração mínima"><NumberInput value={prefs.sleep.durationMinH} onChange={(v) => typeof v === 'number' && sleep({ durationMinH: v })} unit="h" /></Field>
          <Field label="Duração máxima"><NumberInput value={prefs.sleep.durationMaxH} onChange={(v) => typeof v === 'number' && sleep({ durationMaxH: v })} unit="h" /></Field>
          <Field label="Deitar"><TextInput type="time" value={prefs.sleep.bedtime} onChange={(e) => sleep({ bedtime: e.target.value })} /></Field>
          <Field label="Acordar"><TextInput type="time" value={prefs.sleep.wake} onChange={(e) => sleep({ wake: e.target.value })} /></Field>
          <Field label="Limite de cafeína"><TextInput type="time" value={prefs.sleep.caffeineCutoff} onChange={(e) => sleep({ caffeineCutoff: e.target.value })} /></Field>
          <Field label="Meia-vida da cafeína (modelo)"><NumberInput value={prefs.sleep.caffeineHalfLifeH} onChange={(v) => typeof v === 'number' && sleep({ caffeineHalfLifeH: v })} unit="h" /></Field>
          <Field label="Silêncio: início"><TextInput type="time" value={prefs.quietStart} onChange={(e) => sp({ quietStart: e.target.value })} /></Field>
          <Field label="Silêncio: fim"><TextInput type="time" value={prefs.quietEnd} onChange={(e) => sp({ quietEnd: e.target.value })} /></Field>
        </div>
      </Card>
      <Card className="space-y-3">
        <CardTitle>Hidratação</CardTitle>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Mínimo"><NumberInput value={prefs.hydrationMinMl} onChange={(v) => typeof v === 'number' && sp({ hydrationMinMl: v })} unit="ml" /></Field>
          <Field label="Máximo"><NumberInput value={prefs.hydrationMaxMl} onChange={(v) => typeof v === 'number' && sp({ hydrationMaxMl: v })} unit="ml" /></Field>
          <Field label="Extra em dia de treino"><NumberInput value={prefs.hydrationTrainingExtraMl} onChange={(v) => typeof v === 'number' && sp({ hydrationTrainingExtraMl: v })} unit="ml" /></Field>
        </div>
      </Card>
      <Card className="space-y-2">
        <CardTitle>Refeições e rotinas</CardTitle>
        {prefs.meals.map((m, i) => (
          <div key={m.id} className="grid grid-cols-[110px_1fr] gap-2">
            <TextInput type="time" value={m.time} onChange={(e) => sp({ meals: prefs.meals.map((x, j) => (j === i ? { ...x, time: e.target.value } : x)) })} aria-label={`Horário de ${m.label}`} />
            <TextInput value={m.label} onChange={(e) => sp({ meals: prefs.meals.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} aria-label="Nome da refeição" />
          </div>
        ))}
        <p className="pt-2 text-[13px] font-medium text-text-2">Rotina noturna e matinal</p>
        {prefs.routine.map((r, i) => (
          <div key={r.id} className="grid grid-cols-[110px_1fr] gap-2">
            <TextInput type="time" value={r.time} onChange={(e) => sp({ routine: prefs.routine.map((x, j) => (j === i ? { ...x, time: e.target.value } : x)) })} aria-label={`Horário de ${r.label}`} />
            <TextInput value={r.label} onChange={(e) => sp({ routine: prefs.routine.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} aria-label="Passo da rotina" />
          </div>
        ))}
      </Card>
      <Button variant="primary" full onClick={async () => { await actions.updateProfile(p); await actions.updatePrefs(prefs); toast('Metas salvas'); }}>Salvar</Button>
    </>
  );
}

const KIND_LABEL: Record<Reminder['kind'], string> = { meal: 'Refeição', hydration: 'Hidratação', creatine: 'Creatina', supplement: 'Suplemento', workout: 'Treino', checkin: 'Check-in', caffeine_cutoff: 'Cafeína', routine: 'Rotina', bedtime: 'Dormir', measurement: 'Medidas', inventory: 'Estoque' };
const WD = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

function RemindersSection() {
  const c = useCtx();
  const [perm, setPerm] = useState<string>('…');
  useEffect(() => { notificationPermission().then(setPerm); }, []);
  const upd = (r: Reminder, patch: Partial<Reminder>) => store.upsert('reminders', { ...r, ...patch });
  const creatine = c.s.supplementPlans.find((p) => p.ingredientId === 'creatine');
  return (
    <>
      <Card>
        <CardTitle icon={Bell} action={<Badge tone={perm === 'granted' ? 'good' : 'warn'}>{perm === 'granted' ? 'Permitido' : perm === 'unsupported' ? 'Indisponível no navegador' : perm === 'denied' ? 'Negado' : 'Não solicitado'}</Badge>}>Notificações</CardTitle>
        {!isNative && <Note>Lembretes funcionam no app Android. Na versão web eles ficam salvos, mas não disparam.</Note>}
        {isNative && perm !== 'granted' && <Button variant="primary" onClick={async () => setPerm(String(await requestNotificationPermission()))}>Permitir notificações</Button>}
        {isNative && perm === 'granted' && <Button size="sm" onClick={async () => { await sendTestNotification(); toast('Teste agendado para 3 s'); }}>Enviar teste</Button>}
        <p className="mt-2 text-xs text-text-3">Nada é agendado entre {c.prefs.quietStart} e {c.prefs.quietEnd} (silêncio). Notificações têm “Adiar 15 min”.</p>
      </Card>
      {creatine && (
        <Card>
          <Toggle checked={creatine.remindersEnabled} onChange={async (v) => { if (v) setPerm(String(await requestNotificationPermission())); await store.upsert('supplementPlans', { ...creatine, remindersEnabled: v }); }} label={`Creatina às ${creatine.times.join(', ')}`} description="Configurado no plano de suplementação; “Feito” na notificação registra a dose (sem duplicar)." />
        </Card>
      )}
      <Card className="!p-0">
        <ul className="divide-y divide-line">
          {c.s.reminders.filter((r) => r.kind !== 'creatine').map((r) => {
            const quiet = inQuietHours(r.time, c.prefs.quietStart, c.prefs.quietEnd);
            return (
              <li key={r.id} className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{r.label} <span className="text-xs text-text-3">· {KIND_LABEL[r.kind]}</span></p>
                    {quiet && <p className="text-xs text-warn">Dentro do período de silêncio — não será enviado.</p>}
                  </div>
                  <TextInput type="time" className="!h-9 w-28" value={r.time} onChange={(e) => upd(r, { time: e.target.value })} aria-label={`Horário: ${r.label}`} />
                  <div className="w-14"><Toggle checked={r.enabled} onChange={async (v) => { if (v && isNative) setPerm(String(await requestNotificationPermission())); upd(r, { enabled: v }); }} label="" ariaLabel={`Ativar lembrete: ${r.label}`} /></div>
                </div>
                <div className="mt-2 flex gap-1" role="group" aria-label="Dias da semana">
                  {WD.map((l, i) => {
                    const on = r.weekdays.includes(i);
                    return <button key={i} aria-pressed={on} onClick={() => upd(r, { weekdays: on ? r.weekdays.filter((x) => x !== i) : [...r.weekdays, i].sort() })} className={`size-8 rounded-lg text-xs ${on ? 'bg-surface-3 font-semibold text-text' : 'text-text-3'}`}>{l}</button>;
                  })}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}

function IntegrationsSection() {
  const c = useCtx();
  const [avail, setAvail] = useState<string>('…');
  const [granted, setGranted] = useState<HCType[]>([]);
  const [busy, setBusy] = useState(false);
  const sync = c.s.syncState[0];
  useEffect(() => {
    hcAvailability().then((a) => {
      setAvail(a);
      if (a === 'available') hcGranted().then((g) => setGranted(g.granted)).catch(() => undefined);
    });
  }, []);
  const consent = c.prefs.healthConnectConsent;
  const imported = c.s.healthRecords.reduce<Record<string, number>>((a, r) => ({ ...a, [r.type]: (a[r.type] ?? 0) + 1 }), {});
  return (
    <>
      <Card className="space-y-3">
        <CardTitle icon={HeartPulse} color="var(--recovery)" action={<Badge tone={avail === 'available' ? 'good' : 'neutral'}>{{ available: 'Disponível', not_installed: 'Não instalado', update_required: 'Atualização necessária', unsupported: 'Indisponível' }[avail] ?? avail}</Badge>}>Android Health Connect</CardTitle>
        <p className="text-sm text-text-2">Importa opcionalmente sono, peso, passos, frequência cardíaca de repouso, VFC, exercícios e energia — incluindo dados do Samsung Health quando ele compartilha com o Health Connect. Dados importados são estimativas do dispositivo, não medições clínicas.</p>
        <Note tone="warn">Integração implementada com uma ponte Kotlin própria, mas ainda NÃO testada em aparelho real. Todas as funções manuais continuam funcionando sem ela.</Note>
        {avail === 'unsupported' && <p className="text-sm text-text-2">Disponível apenas no app Android (Android 9+ com Health Connect).</p>}
        {avail === 'not_installed' && <p className="text-sm text-text-2">Instale o Health Connect pela Play Store (no Android 14+ ele já faz parte do sistema).</p>}
        {avail === 'available' && (
          <>
            <Toggle checked={consent} onChange={(v) => actions.updatePrefs({ healthConnectConsent: v })} label="Autorizo importar dados do Health Connect" description="Os dados ficam apenas neste aparelho. Você pode revogar a qualquer momento." />
            {consent && (
              <>
                <ul className="space-y-1 text-sm">{HC_TYPES.map((t) => <li key={t.type} className="flex justify-between"><span>{t.label}</span><span className={granted.includes(t.type) ? 'text-good' : 'text-text-3'}>{granted.includes(t.type) ? `permitido · ${imported[t.type] ?? 0} importados` : 'não permitido'}</span></li>)}</ul>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={async () => { try { const r = await hcRequest(HC_TYPES.map((t) => t.type)); setGranted(r.granted); } catch (e) { toast(`Erro: ${String(e)}`, 'crit'); } }}>Escolher permissões</Button>
                  <Button variant="primary" icon={RefreshCw} disabled={busy || !granted.length} onClick={async () => { setBusy(true); try { const r = await hcSync(30); toast(`Importados: ${Object.values(r.imported).reduce((a, b) => a + b, 0)} · ignorados (duplicados): ${r.skipped}`, r.errors.length ? 'warn' : 'good'); } finally { setBusy(false); } }}>{busy ? 'Sincronizando…' : 'Sincronizar 30 dias'}</Button>
                  <Button variant="ghost" onClick={() => hcOpenSettings()}>Gerenciar no Health Connect</Button>
                </div>
              </>
            )}
          </>
        )}
        <p className="text-xs text-text-3">Última sincronização: {sync?.lastSyncAt ? new Date(sync.lastSyncAt).toLocaleString('pt-BR', { timeZone: c.tz }) : 'nunca'}{sync?.lastError ? ` · erros: ${sync.lastError}` : ''}</p>
      </Card>
      <Card>
        <CardTitle>Outras integrações</CardTitle>
        <ul className="space-y-1 text-sm text-text-2">
          <li>• Sincronização em nuvem: não implementada (local-first). Arquitetura preparada para backend futuro opcional.</li>
          <li>• USDA FoodData Central e TBCA: integração pendente (licença/chave de API).</li>
          <li>• Leitura de código de barras: funciona no Android contra seus alimentos cadastrados; base externa (ex.: Open Food Facts) não integrada.</li>
        </ul>
      </Card>
    </>
  );
}

function DataSection() {
  const c = useCtx();
  const [confirmText, setConfirmText] = useState('');
  const counts = Object.entries(c.s).map(([k, v]) => [k, (v as unknown[]).length] as const).filter(([, n]) => n > 0);
  return (
    <>
      <Card className="space-y-3">
        <CardTitle icon={Database} hint={`Armazenamento: ${store.adapter.kind === 'sqlite' ? 'SQLite (privado do app)' : 'IndexedDB do navegador'}`}>Backup</CardTitle>
        <p className="text-sm text-text-2">O backup inclui todos os registros e fotos de progresso. Guarde-o em local seguro — ele contém dados de saúde.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" icon={Download} onClick={async () => { const p = await saveTextFile(`hypertrophy-os-backup-${c.today}.json`, JSON.stringify(store.exportAll())); toast(`Backup salvo: ${p}`); }}>Exportar backup (JSON)</Button>
          <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface-2 px-4 text-sm">
            <Upload className="size-4" /> Restaurar backup
            <input type="file" accept="application/json,.json" className="sr-only" onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const json = JSON.parse(await f.text());
                const v = store.validateBackup(json);
                if (!v.ok) { toast(`Backup inválido: ${v.errors.slice(0, 2).join('; ')}`, 'crit'); return; }
                if (!confirm('Restaurar este backup substituirá TODOS os dados atuais deste aparelho. Continuar?')) return;
                await store.replaceAll(v.data, v.schemaVersion);
                toast('Backup restaurado');
              } catch (err) {
                toast(`Não foi possível ler o arquivo: ${String(err)}`, 'crit');
              } finally {
                e.target.value = '';
              }
            }} />
          </label>
        </div>
        <details className="text-xs text-text-3"><summary className="cursor-pointer">Registros armazenados</summary><ul className="tabular mt-2 grid grid-cols-2 gap-x-4">{counts.map(([k, n]) => <li key={k} className="flex justify-between"><span>{k}</span><span>{fmt(n)}</span></li>)}</ul></details>
      </Card>
      <Card className="space-y-3">
        <CardTitle icon={Lock}>Privacidade</CardTitle>
        <ul className="list-disc space-y-1 pl-5 text-sm text-text-2">
          <li>Sem conta e sem nuvem: tudo fica neste aparelho.</li>
          <li>Nenhum dado pessoal é enviado a serviços externos. Links externos (fabricantes, PubMed) só abrem quando você toca.</li>
          <li>Health Connect só é usado com seu consentimento explícito e permissões granulares.</li>
          <li>Fotos ficam no armazenamento privado do app.</li>
          <li>Bloqueio do app: use o bloqueio de tela / Pasta Segura do Android. Bloqueio biométrico próprio ainda não implementado.</li>
        </ul>
      </Card>
      <Card tone="crit" className="space-y-3">
        <CardTitle icon={Trash2} color="var(--crit)">Excluir todos os dados</CardTitle>
        <p className="text-sm">Apaga permanentemente todos os registros deste aparelho e recomeça com a configuração inicial. Exporte um backup antes.</p>
        <Field label='Digite "EXCLUIR" para confirmar'><TextInput value={confirmText} onChange={(e) => setConfirmText(e.target.value)} /></Field>
        <Button variant="danger" disabled={confirmText !== 'EXCLUIR'} onClick={async () => { await store.wipe(); setConfirmText(''); toast('Todos os dados foram apagados', 'info'); }}>Excluir tudo</Button>
      </Card>
    </>
  );
}

function AppearanceSection() {
  const c = useCtx();
  return (
    <Card className="space-y-3">
      <CardTitle icon={Palette}>Aparência e interação</CardTitle>
      <Field label="Tema"><Segmented label="Tema" value={c.prefs.theme} onChange={(v) => actions.updatePrefs({ theme: v })} options={[{ value: 'dark', label: 'Escuro' }, { value: 'light', label: 'Claro' }, { value: 'system', label: 'Sistema' }]} /></Field>
      <Field label="Movimento reduzido"><Segmented label="Movimento" value={c.prefs.reducedMotion} onChange={(v) => actions.updatePrefs({ reducedMotion: v })} options={[{ value: 'system', label: 'Sistema' }, { value: 'on', label: 'Reduzir' }, { value: 'off', label: 'Normal' }]} /></Field>
      <Toggle checked={c.prefs.haptics} onChange={(v) => actions.updatePrefs({ haptics: v })} label="Vibração (feedback tátil)" description="Somente no app Android." />
      <p className="text-xs text-text-3">Hypertrophy OS 3.0 · esquema de dados v3</p>
    </Card>
  );
}

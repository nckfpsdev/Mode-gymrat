import { useMemo } from 'react';
import { CheckCircle2, CircleDashed, HelpCircle, Stethoscope, XCircle } from 'lucide-react';
import { useCtx } from '@/state/actions';
import { analyzeNonRestorative } from '@/domain/sleep';
import { navigate } from '@/app/router';
import { Button, Card, CardTitle, Note, Page } from '@/ui/kit';

const TIPS: Record<string, string> = {
  opportunity: `Antecipe o horário de deitar em 15–30 min por semana até a oportunidade de sono cobrir a meta.`,
  schedule: 'Fixe o horário de acordar todos os dias (inclusive fim de semana) — é a âncora mais forte do ritmo.',
  awakenings: 'Reduza líquidos nas 2 h antes de deitar, avalie temperatura e ruído; anote o que acontece nos despertares.',
  latency: 'Rotina de desaceleração de 30–60 min; se não dormir em ~20 min, levante e volte com sono.',
  caffeine: 'Experimente 2 semanas sem cafeína após o horário limite e compare.',
  evening_training: 'Se possível, termine treinos intensos ≥ 1–2 h antes de deitar; banho morno e refeição leve após.',
  stress: 'Reserve 10 min antes da rotina para anotar pendências; respiração lenta 4–6.',
  environment: 'Quarto fresco, escuro e silencioso; cortina blackout ou máscara; ventilador para ruído e temperatura.',
  screens: 'Celular fora do quarto ou em modo noturno; leitura em papel.',
  alcohol: 'Álcool fragmenta o sono — observe noites com e sem.',
};

export default function NonRestorative() {
  const c = useCtx();
  const r = useMemo(() => analyzeNonRestorative(c.s.sleep, c.s.checkins, c.s.caffeine, c.s.sessions, c.prefs.sleep, c.tz, c.today), [c]);
  return (
    <Page title="Por que não estou acordando descansado?" subtitle="Fatores possíveis nos últimos 14 dias — sem diagnóstico" back="/sono">
      {r.professionalAdvice && (
        <Card tone="crit">
          <CardTitle icon={Stethoscope} color="var(--crit)">Sinais que merecem avaliação profissional</CardTitle>
          <ul className="list-disc space-y-1 pl-5 text-sm">{r.warningSigns.map((w) => <li key={w}>{w}</li>)}</ul>
          <p className="mt-2 text-sm text-text-2">Procure um médico (clínico geral ou especialista em medicina do sono). Ronco alto, pausas respiratórias, cefaleia matinal e sonolência excessiva podem ter causas tratáveis que só uma avaliação identifica. Suplementos não substituem essa investigação.</p>
        </Card>
      )}
      <Card>
        <CardTitle icon={HelpCircle} color="var(--sleep)" hint={`${r.nights} noites analisadas · ${r.nonRestorativeNights} com sono não reparador relatado`}>Possíveis fatores contribuintes</CardTitle>
        {!r.enoughData && <Note>Registre pelo menos 5 noites (e os check-ins matinais) para que os fatores possam ser avaliados.</Note>}
        <ul className="mt-2 divide-y divide-line">
          {r.factors.map((f) => (
            <li key={f.key} className="flex gap-3 py-3">
              {f.present === null ? <CircleDashed className="mt-0.5 size-5 shrink-0 text-text-3" aria-label="Dados insuficientes" /> : f.present ? <XCircle className="mt-0.5 size-5 shrink-0 text-warn" aria-label="Presente" /> : <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-good" aria-label="Não observado" />}
              <div className="min-w-0">
                <p className="text-[15px] font-medium">{f.label}</p>
                <p className="text-sm text-text-2">{f.detail}</p>
                {f.present && <p className="mt-1 text-sm text-text">Experimento: {TIPS[f.key]}</p>}
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <Note>Esta análise identifica padrões comportamentais e ambientais possivelmente associados ao sono pouco reparador. Não diagnostica insônia, apneia do sono ou qualquer distúrbio. Se o sono continuar não reparador apesar de oportunidade de sono adequada e hábitos ajustados, procure avaliação.</Note>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => navigate('/sono/registro')}>Registrar noite</Button>
        <Button onClick={() => navigate('/recuperacao/checkin')}>Check-in</Button>
        <Button onClick={() => navigate('/sono/rotina')}>Rotina noturna</Button>
      </div>
    </Page>
  );
}

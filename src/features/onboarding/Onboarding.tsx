import { useState } from 'react';
import { ShieldCheck, Lock, Activity } from 'lucide-react';
import { actions } from '@/state/actions';
import { useSnapshot } from '@/state/store';
import { Button, Card, Field, NumberInput, Note } from '@/ui/kit';
import { bmi } from '@/domain/metabolic';

export default function Onboarding() {
  const s = useSnapshot();
  const p = s.profile[0];
  const [step, setStep] = useState(0);
  const [age, setAge] = useState<number | ''>(p.age);
  const [height, setHeight] = useState<number | ''>(p.heightCm);
  const [weight, setWeight] = useState<number | ''>(p.baselineWeightKg);
  const [goal, setGoal] = useState<number | ''>(p.goalWeightKg);
  const valid = [age, height, weight, goal].every((v) => typeof v === 'number' && v > 0);

  async function finish() {
    if (!valid) return;
    if (weight !== p.baselineWeightKg) {
      const base = s.measurements.find((m) => m.id === 'baseline');
      if (base) await (await import('@/state/store')).store.upsert('measurements', { ...base, weightKg: weight as number, note: `Peso inicial informado na configuração (${String(weight).replace('.', ',')} kg).` });
    }
    await actions.updateProfile({ age: age as number, heightCm: height as number, baselineWeightKg: weight as number, goalWeightKg: goal as number });
    await actions.updatePrefs({ onboardingDone: true });
  }

  return (
    <div className="pt-safe mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-4 py-10">
      <div className="mb-6 flex items-center gap-3">
        <img src="/icon.svg" alt="" className="size-11" />
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em]">Hypertrophy OS</h1>
          <p className="text-sm text-text-2">Seu sistema pessoal de hipertrofia, nutrição, sono e recuperação.</p>
        </div>
      </div>
      {step === 0 && (
        <Card className="space-y-4">
          <h2 className="text-lg font-semibold">Confirme seus dados iniciais</h2>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Idade"><NumberInput value={age} onChange={setAge} unit="anos" /></Field>
            <Field label="Altura"><NumberInput value={height} onChange={setHeight} unit="cm" /></Field>
            <Field label="Peso atual" hint="Linha de base"><NumberInput value={weight} onChange={setWeight} unit="kg" /></Field>
            <Field label="Meta inicial"><NumberInput value={goal} onChange={setGoal} unit="kg" /></Field>
          </div>
          {valid && <p className="text-sm text-text-2">IMC inicial: <span className="tabular font-semibold text-text">{bmi(weight as number, height as number).toFixed(1).replace('.', ',')}</span></p>}
          <p className="text-xs text-text-3">Tudo pode ser editado depois em Configurações. Nenhum histórico será criado além deste peso inicial.</p>
          <Button variant="primary" full disabled={!valid} onClick={() => setStep(1)}>Continuar</Button>
        </Card>
      )}
      {step === 1 && (
        <Card className="space-y-4">
          <h2 className="text-lg font-semibold">Como o app funciona</h2>
          <div className="space-y-3 text-sm text-text-2">
            <p className="flex gap-3"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-accent-ink" /> É uma ferramenta pessoal de bem-estar e treino — não faz diagnósticos médicos, de deficiências nutricionais ou de distúrbios do sono.</p>
            <p className="flex gap-3"><Activity className="mt-0.5 size-5 shrink-0 text-recovery" /> Metas e índices são estimativas transparentes. Nada muda nas suas metas, treino ou suplementação sem sua aprovação.</p>
            <p className="flex gap-3"><Lock className="mt-0.5 size-5 shrink-0 text-sleep" /> Seus dados ficam apenas neste dispositivo. Não há conta, nuvem ou envio de dados sem seu consentimento.</p>
          </div>
          <Note>As metas iniciais (2.450 kcal · 125 g P · 330 g C · 70 g G) são pontos de partida. O motor adaptativo propõe ajustes com base na sua tendência de peso real.</Note>
          <div className="flex gap-2">
            <Button onClick={() => setStep(0)}>Voltar</Button>
            <Button variant="primary" full onClick={finish}>Começar</Button>
          </div>
        </Card>
      )}
    </div>
  );
}

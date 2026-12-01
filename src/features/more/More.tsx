import { ALL } from '@/app/nav';
import { useCtx } from '@/state/actions';
import { Card, LinkRow, Page } from '@/ui/kit';

const SUB: Record<string, string> = {
  '/suplementos': 'Evidência, produtos, plano e creatina',
  '/hidratacao': 'Água e eletrólitos',
  '/corpo': 'Peso, medidas e fotos privadas',
  '/relatorios': 'Semanal, mensal, CSV e impressão',
  '/biblioteca': 'Referências científicas verificadas',
  '/config': 'Perfil, metas, lembretes, integrações e dados',
  '/sono': 'Sono, rotina e cafeína',
  '/nutricao/micros': 'Vitaminas, minerais e lacunas',
  '/nutricao/adaptativa': 'Metas que evoluem com você',
};

export default function More() {
  const c = useCtx();
  const items = ALL.filter((n) => !['/', '/treino', '/nutricao', '/recuperacao'].includes(n.to));
  return (
    <Page title="Mais" subtitle={`${c.profile.primaryGoal} · ${c.profile.secondaryGoal}`}>
      <Card className="!p-2">{items.map((n) => <LinkRow key={n.to} icon={n.icon} title={n.label} subtitle={SUB[n.to]} to={n.to} />)}</Card>
      <p className="px-1 text-center text-xs text-text-3">Hypertrophy OS 3.0 · ferramenta pessoal de bem-estar e treino — não é um sistema de diagnóstico médico.</p>
    </Page>
  );
}

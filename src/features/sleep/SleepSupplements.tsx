import { INGREDIENTS, GRADE_LABEL } from '@/data/ingredients';
import { Badge, Card, LinkRow, Note, Page } from '@/ui/kit';

export default function SleepSupplements() {
  const list = INGREDIENTS.filter((i) => i.category === 'sleep');
  return (
    <Page title="Suplementos e sono" subtitle="Biblioteca educativa — nada é recomendado automaticamente" back="/sono">
      <Note tone="warn">Nenhum suplemento substitui investigar sono persistentemente não reparador. O app não recomenda sedativos nem medicamentos. Melatonina não é solução universal.</Note>
      <Card className="!p-2">
        {list.map((i) => <LinkRow key={i.id} title={<span className="flex items-center gap-2">{i.name} <Badge tone={i.grade === 'limited' ? 'warn' : 'info'}>{GRADE_LABEL[i.grade]}</Badge></span>} subtitle={i.indication} to={`/suplementos/ingrediente/${i.id}`} />)}
      </Card>
      <Note>Evidência estabelecida vs. preliminar: para adultos jovens sem distúrbio diagnosticado, os estudos com magnésio, glicina e L-teanina são pequenos e preliminares; para melatonina, o efeito médio em meta-análise é de poucos minutos. Comportamento (horário regular, oportunidade de sono, cafeína, luz) tem efeito muito maior.</Note>
    </Page>
  );
}

import { FlaskConical } from 'lucide-react';
import { INGREDIENT_INDEX, GRADE_LABEL, CATEGORY_LABEL } from '@/data/ingredients';
import { REFERENCE_INDEX, EVIDENCE_CLASS_LABEL } from '@/data/references';
import { useCtx } from '@/state/actions';
import { navigate } from '@/app/router';
import { Badge, Card, CardTitle, Empty, LinkRow, Note, Page } from '@/ui/kit';

export default function IngredientDetail({ params }: { params: Record<string, string> }) {
  const c = useCtx();
  const i = INGREDIENT_INDEX[params.id];
  if (!i) return <Page title="Ingrediente" back="/suplementos"><Empty icon={FlaskConical} title="Não encontrado" /></Page>;
  const products = c.s.supplementProducts.filter((p) => p.ingredientId === i.id);
  const list = (t: string, xs: string[]) => xs.length > 0 && <div><p className="font-medium">{t}</p><ul className="list-disc pl-5 text-text-2">{xs.map((x) => <li key={x}>{x}</li>)}</ul></div>;
  return (
    <Page title={i.name} subtitle={CATEGORY_LABEL[i.category]} back={i.category === 'sleep' ? '/sono/suplementos' : '/suplementos'}>
      <Card>
        <div className="mb-3 flex flex-wrap gap-1.5"><Badge tone={i.grade === 'strong' ? 'good' : i.grade === 'moderate' ? 'info' : 'warn'}>{GRADE_LABEL[i.grade]}</Badge><Badge>Indicação: {i.indication}</Badge></div>
        <p className="text-sm">{i.purpose}</p>
        {i.studiedDose && <p className="mt-2 text-sm"><b>Doses estudadas:</b> <span className="text-text-2">{i.studiedDose}</span></p>}
        {i.whyNotRoutine && <Note tone="warn">{i.whyNotRoutine}</Note>}
        <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          {list('Benefícios', i.benefits)}
          {list('Limitações', i.limitations)}
          {list('Segurança', i.safety)}
          {list('Contraindicações', i.contraindications)}
          {list('Efeitos adversos', i.adverse)}
        </div>
        <p className="mt-3 text-sm"><b>Relação com hipertrofia:</b> <span className="text-text-2">{i.hypertrophy}</span></p>
        <p className="text-sm"><b>Relação com recuperação:</b> <span className="text-text-2">{i.recovery}</span></p>
      </Card>
      <Card>
        <CardTitle>Referências</CardTitle>
        {i.refs.length === 0 ? <p className="text-sm text-text-2">Sem referência específica cadastrada.</p> : (
          <ul className="space-y-3 text-sm">
            {i.refs.map((id) => REFERENCE_INDEX[id]).filter(Boolean).map((r) => (
              <li key={r.id}>
                <a className="font-medium text-accent-ink underline" href={r.url} target="_blank" rel="noopener noreferrer">{r.title}</a>
                <p className="text-xs text-text-2">{r.authors} · {r.journal} · {r.year} · {EVIDENCE_CLASS_LABEL[r.evidence]}</p>
                <p className="mt-1 text-text-2">{r.practical}</p>
              </li>
            ))}
          </ul>
        )}
        <button className="mt-3 text-sm text-accent-ink" onClick={() => navigate('/biblioteca')}>Abrir Biblioteca Científica</button>
      </Card>
      {products.length > 0 && (
        <Card className="!p-2">
          <h2 className="px-2 pt-2 text-sm font-semibold">Produtos no catálogo</h2>
          {products.map((p) => <LinkRow key={p.id} title={p.name} subtitle={p.manufacturer} to={`/suplementos/produto/${p.id}`} />)}
        </Card>
      )}
    </Page>
  );
}

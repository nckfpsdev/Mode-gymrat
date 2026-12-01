import { PROTOCOLS } from '@/data/protocols';
import { REFERENCE_INDEX } from '@/data/references';
import { Badge, Card, Disclosure, Note, Page } from '@/ui/kit';

export default function Protocols() {
  return (
    <Page title="Estratégias de recuperação" subtitle="Educativo, com nível de evidência" back="/recuperacao">
      <Note>Aliviar a dor muscular é diferente de acelerar o reparo muscular. Técnicas marcadas como “alívio de sintomas” podem melhorar como você se sente, sem evidência de que acelerem a adaptação.</Note>
      {PROTOCOLS.map((p) => (
        <Card key={p.id}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[15px] font-semibold">{p.name}</h2>
            <Badge tone={p.evidence === 'forte' ? 'good' : p.evidence === 'moderada' ? 'info' : 'warn'}>Evidência {p.evidence}</Badge>
            {p.symptomOnly && <Badge>Alívio de sintomas</Badge>}
          </div>
          <p className="mt-1 text-sm text-text-2">{p.purpose} · {p.duration}</p>
          <Disclosure summary="Como fazer, benefícios e limitações">
            <ul className="list-disc space-y-1 pl-4">{p.how.map((h) => <li key={h}>{h}</li>)}</ul>
            <p className="mt-2"><b className="text-text">Benefícios:</b> {p.benefits}</p>
            <p><b className="text-text">Limitações:</b> {p.limitations}</p>
            <p><b className="text-text">Precauções:</b> {p.precautions}</p>
            {p.refs.length > 0 && <p className="mt-2 text-xs">Referências: {p.refs.map((r) => REFERENCE_INDEX[r]).filter(Boolean).map((r) => <a key={r.id} className="mr-2 text-accent-ink underline" href={r.url} target="_blank" rel="noopener noreferrer">{r.authors.split(',')[0]} {r.year}</a>)}</p>}
          </Disclosure>
        </Card>
      ))}
    </Page>
  );
}

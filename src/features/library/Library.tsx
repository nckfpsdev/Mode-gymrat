import { useMemo, useState } from 'react';
import { BookOpen, ExternalLink, Search } from 'lucide-react';
import { REFERENCES, LIBRARY_TOPICS, EVIDENCE_CLASS_LABEL } from '@/data/references';
import { norm } from '@/lib/foods';
import { Badge, Card, Note, Page, Pill, TextInput } from '@/ui/kit';

export default function Library() {
  const [topic, setTopic] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const list = useMemo(() => REFERENCES.filter((r) => (!topic || r.topics.includes(topic)) && (!q || norm(`${r.title} ${r.authors} ${r.practical}`).includes(norm(q)))), [topic, q]);
  const topics = Object.entries(LIBRARY_TOPICS).filter(([k]) => REFERENCES.some((r) => r.topics.includes(k)));
  return (
    <Page title="Biblioteca científica" subtitle={`${REFERENCES.length} referências · metadados conferidos em 01/12/2026`} back="/mais">
      <div className="relative"><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-3" /><TextInput className="pl-9" placeholder="Buscar título, autor ou tema" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar referência" /></div>
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <Pill active={!topic} onClick={() => setTopic(null)}>Todos</Pill>
        {topics.map(([k, l]) => <Pill key={k} active={topic === k} onClick={() => setTopic(k)}>{l}</Pill>)}
      </div>
      <Note>Artigos do PubMed tiveram título, autores, periódico, ano e DOI conferidos via NCBI E-utilities. Páginas institucionais estão marcadas como “link não reverificado”. As interpretações práticas são resumos deste app — consulte a fonte. Evidência sobre um ingrediente não equivale a evidência sobre um produto comercial.</Note>
      {list.map((r) => (
        <Card key={r.id}>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="info">{EVIDENCE_CLASS_LABEL[r.evidence]}</Badge>
            <Badge>{r.year}</Badge>
            {r.verification === 'pubmed_esummary' ? <Badge tone="good">Metadados verificados</Badge> : <Badge tone="warn">Link não reverificado</Badge>}
          </div>
          <h2 className="mt-2 text-[15px] leading-snug font-semibold">{r.title}</h2>
          <p className="mt-0.5 text-xs text-text-2">{r.authors} · <i>{r.journal}</i>{r.doi ? ` · DOI ${r.doi}` : ''}{r.pmid ? ` · PMID ${r.pmid}` : ''}</p>
          <dl className="mt-2 space-y-1 text-sm">
            <div><dt className="inline font-medium">População: </dt><dd className="inline text-text-2">{r.population}</dd></div>
            <div><dt className="inline font-medium">Interpretação prática: </dt><dd className="inline text-text-2">{r.practical}</dd></div>
            <div><dt className="inline font-medium">Limitações: </dt><dd className="inline text-text-2">{r.limitations}</dd></div>
          </dl>
          <a href={r.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm text-accent-ink underline"><ExternalLink className="size-3.5" /> Abrir fonte</a>
        </Card>
      ))}
      {list.length === 0 && <Card><p className="flex items-center gap-2 text-sm text-text-2"><BookOpen className="size-4" /> Nenhuma referência encontrada.</p></Card>}
    </Page>
  );
}

import { History as HistoryIcon, Trophy } from 'lucide-react';
import { useCtx } from '@/state/actions';
import { personalRecords, exerciseById } from '@/domain/training';
import { fmtDay } from '@/domain/time';
import { navigate } from '@/app/router';
import { Badge, Card, CardTitle, Empty, Page, fmt } from '@/ui/kit';

export default function History() {
  const c = useCtx();
  const sessions = [...c.s.sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const prs = Object.entries(personalRecords(c.s.sessions)).filter(([, v]) => v.e1rm || v.load);
  return (
    <Page title="Histórico de treinos" back="/treino">
      <Card>
        <CardTitle icon={Trophy} color="var(--fat)">Recordes pessoais</CardTitle>
        {prs.length === 0 ? <p className="text-sm text-text-2">Nenhum recorde ainda.</p> : (
          <ul className="divide-y divide-line">
            {prs.map(([id, r]) => (
              <li key={id}><button className="tabular flex w-full justify-between gap-2 py-2 text-left text-sm hover:bg-surface-2" onClick={() => navigate(`/treino/exercicio/${id}`)}>
                <span className="truncate">{exerciseById(id, c.s.customExercises)?.name ?? id}</span>
                <span className="shrink-0 text-text-2">{r.load ? `${fmt(r.load.value, 1)} kg` : ''}{r.e1rm ? ` · 1RM est. ${fmt(r.e1rm.value, 1)}` : ''}</span>
              </button></li>
            ))}
          </ul>
        )}
      </Card>
      <Card className="!p-2">
        {sessions.length === 0 ? <Empty icon={HistoryIcon} title="Nenhuma sessão registrada" /> : (
          <ul className="divide-y divide-line">
            {sessions.map((s) => (
              <li key={s.id}><button className="flex w-full items-center gap-3 px-2 py-2.5 text-left hover:bg-surface-2" onClick={() => navigate(`/treino/sessao/${s.id}`)}>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium">{s.name}</p>
                  <p className="text-xs text-text-2">{fmtDay(s.date, { weekday: true, year: true })} · {s.sets.filter((x) => x.type === 'working').length} séries{s.difficulty ? ` · esforço ${s.difficulty}/10` : ''}{s.finishedAt ? ` · ${Math.round((new Date(s.finishedAt).getTime() - new Date(s.startedAt).getTime()) / 60000)} min` : ''}</p>
                </div>
                <Badge tone={s.status === 'completed' ? 'good' : s.status === 'in_progress' ? 'accent' : 'neutral'}>{s.status === 'completed' ? 'Concluído' : s.status === 'in_progress' ? 'Em andamento' : 'Abandonado'}</Badge>
              </button></li>
            ))}
          </ul>
        )}
      </Card>
    </Page>
  );
}

import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Archive, ArchiveRestore, ArrowRight, Plus, Target } from 'lucide-react';
import { useStore } from '@/app/store';
import { allRoadmaps, nextPendingLesson, roadmapProgress } from '@/domain/metrics';
import { formatMinutesShort, formatShortDate } from '@/domain/dates';
import { Badge, Button, Card, EmptyState, ProgressBar, cx } from '@/components/ui';
import AddRoadmapDialog from './AddRoadmapDialog';
import { nextReward } from '@/domain/profile';
import RewardLine from '@/features/profile/RewardLine';
import type { UserState } from '@/domain/types';

type Filter = 'active' | 'archived' | 'all';

export default function RoadmapsPage() {
  const state = useStore((s) => s) as unknown as UserState;
  const setArchived = useStore((s) => s.setRoadmapArchived);
  const navigate = useNavigate();
  const [filter, setFilter] = useState<Filter>('active');
  const [addOpen, setAddOpen] = useState(false);

  const roadmaps = useMemo(() => {
    const all = allRoadmaps(state);
    if (filter === 'all') return all;
    if (filter === 'archived') return all.filter((r) => r.archived);
    return all.filter((r) => !r.archived);
  }, [state, filter]);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] font-medium tracking-[-0.02em] text-ink">Roadmaps</h1>
          <p className="mt-2 text-[14px] text-muted">
            Trilhas importadas dos arquivos de conteúdo e trilhas criadas por você.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Filtrar trilhas"
            className="flex rounded-full border border-border bg-white p-1"
          >
            {(
              [
                ['active', 'Ativas'],
                ['archived', 'Arquivadas'],
                ['all', 'Todas'],
              ] as [Filter, string][]
            ).map(([value, label]) => (
              <button
                key={value}
                role="tab"
                aria-selected={filter === value}
                onClick={() => setFilter(value)}
                className={cx(
                  'rounded-full px-4 py-2 text-[13px] font-medium transition-colors',
                  filter === value ? 'bg-green-deep text-white' : 'text-muted hover:text-ink',
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <Button variant="primary" onClick={() => setAddOpen(true)}>
            <Plus size={16} aria-hidden="true" /> Adicionar trilha
          </Button>
        </div>
      </div>

      {roadmaps.length === 0 ? (
        <Card className="p-8">
          <EmptyState
            title={filter === 'archived' ? 'Nenhuma trilha arquivada' : 'Nenhuma trilha ativa'}
            description="Arquivar não apaga o histórico: a trilha volta com todo o progresso."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {roadmaps.map((roadmap) => {
            const progress = roadmapProgress(state, roadmap.id);
            const next = nextPendingLesson(state, roadmap.id);
            const sage = roadmap.accent === 'sage';
            return (
              <Card
                key={roadmap.id}
                tone={roadmap.archived ? 'surface' : sage ? 'sage' : 'pink'}
                className={cx('p-6', roadmap.archived && 'opacity-70')}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className={cx(
                        'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] text-[14px] font-semibold',
                        sage ? 'bg-sage-soft text-green-dark' : 'bg-pink-soft text-pink',
                      )}
                    >
                      {roadmap.shortLabel}
                    </span>
                    <div>
                      <h2 className="text-[18px] font-medium text-ink">{roadmap.title}</h2>
                      <p className="mt-0.5 text-[13px] text-muted">{roadmap.subtitle}</p>
                    </div>
                  </div>
                  {roadmap.archived ? <Badge tone="neutral">Arquivada</Badge> : null}
                </div>

                <p className="mt-4 text-[14px] leading-relaxed text-muted">{roadmap.description}</p>

                {state.profile.goals[roadmap.id]?.objective ? (
                  <p className="mt-3 flex items-start gap-2.5 rounded-[12px] bg-sage-soft/60 px-3.5 py-2.5 text-[13px] leading-relaxed text-green-dark">
                    <Target size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
                    <span>
                      {state.profile.goals[roadmap.id]!.objective}
                      {state.profile.goals[roadmap.id]!.targetDate ? (
                        <span className="text-green-dark/70">
                          {' '}
                          · até {formatShortDate(state.profile.goals[roadmap.id]!.targetDate!)}
                        </span>
                      ) : null}
                    </span>
                  </p>
                ) : null}

                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-muted">
                  <span className="tabular text-[20px] font-medium text-ink">
                    {progress.percent}%
                  </span>
                  <span>
                    {progress.completedLessons} de {progress.totalLessons} atividades
                  </span>
                  <span>
                    {progress.unitsCompleted}/{progress.totalUnits} {progress.unitLabel}
                  </span>
                  <span>Tempo: {formatMinutesShort(progress.minutesStudied)}</span>
                </div>

                <ProgressBar
                  value={progress.percent}
                  tone={sage ? 'sage' : 'pink'}
                  className="mt-3"
                  label={`Progresso de ${roadmap.title}`}
                />

                <RewardLine reward={nextReward(state, roadmap.id)} />

                <div className="mt-5 flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" onClick={() => navigate(`/roadmaps/${roadmap.id}`)}>
                    Ver trilha <ArrowRight size={15} aria-hidden="true" />
                  </Button>
                  {next && !roadmap.archived ? (
                    <Button variant="primary" size="sm" onClick={() => navigate(`/study/${next.id}`)}>
                      Continuar
                    </Button>
                  ) : null}
                  {roadmap.custom ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setArchived(roadmap.id, !roadmap.archived)}
                    >
                      {roadmap.archived ? (
                        <>
                          <ArchiveRestore size={15} aria-hidden="true" /> Reativar
                        </>
                      ) : (
                        <>
                          <Archive size={15} aria-hidden="true" /> Arquivar
                        </>
                      )}
                    </Button>
                  ) : null}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <AddRoadmapDialog open={addOpen} onClose={() => setAddOpen(false)} />
    </>
  );
}

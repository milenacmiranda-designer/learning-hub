/**
 * My Learning Roadmaps — tabela compacta ao lado do Focus Time.
 * No mobile as linhas viram cards, sem perder nenhuma coluna.
 */

import { ChevronRight, Layers, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Card, CardHeader, IconButton, ProgressBar, cx } from '@/components/ui';
import { formatMinutesShort } from '@/domain/dates';
import type { Roadmap, RoadmapProgress } from '@/domain/types';

export interface RoadmapRow {
  roadmap: Roadmap;
  progress: RoadmapProgress;
  nextLessonId: string | null;
}

function statusOf(progress: RoadmapProgress): { label: string; done: boolean } {
  if (progress.totalLessons === 0) return { label: 'Sem atividades', done: false };
  if (progress.completedLessons === 0) return { label: 'Começar', done: false };
  if (progress.completedLessons === progress.totalLessons) return { label: 'Concluída', done: true };
  return { label: 'Continuar', done: false };
}

export default function RoadmapsTableCard({
  rows,
  onAdd,
}: {
  rows: RoadmapRow[];
  onAdd: () => void;
}) {
  const navigate = useNavigate();

  return (
    <Card className="flex flex-col p-6" aria-labelledby="roadmaps-table-title">
      <CardHeader
        titleId="roadmaps-table-title"
        icon={<Layers size={19} strokeWidth={2} aria-hidden="true" />}
        title="My Learning Roadmaps"
        tone="sage"
        action={
          <IconButton label="Adicionar trilha" tone="soft" size={36} onClick={onAdd}>
            <Plus size={18} strokeWidth={2.2} aria-hidden="true" />
          </IconButton>
        }
      />

      {/* Desktop: tabela */}
      <table className="mt-5 hidden w-full border-collapse md:table">
        <caption className="sr-only">Trilhas ativas, progresso, tempo estudado e situação</caption>
        <thead>
          <tr className="text-left text-[12px] font-normal text-muted">
            <th scope="col" className="pb-3 font-normal">
              Trilha
            </th>
            <th scope="col" className="pb-3 font-normal">
              Progresso
            </th>
            <th scope="col" className="pb-3 font-normal">
              Tempo
            </th>
            <th scope="col" className="pb-3 text-right font-normal">
              Status
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ roadmap, progress, nextLessonId }) => {
            const status = statusOf(progress);
            const sage = roadmap.accent === 'sage';
            return (
              <tr key={roadmap.id} className="border-t border-border-soft align-middle">
                <td className="py-3.5 pr-4">
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className={cx(
                        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-[12px] font-semibold',
                        sage ? 'bg-sage-soft text-green-dark' : 'bg-pink-soft text-pink',
                      )}
                    >
                      {roadmap.shortLabel}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[14px] font-medium text-ink">
                        {roadmap.title}
                      </div>
                      <div className="truncate text-[12px] text-muted">{roadmap.subtitle}</div>
                    </div>
                  </div>
                </td>
                <td className="py-3.5 pr-4">
                  <div className="tabular text-[13px] text-ink">{progress.percent}%</div>
                  <ProgressBar
                    value={progress.percent}
                    tone={sage ? 'sage' : 'pink'}
                    className="mt-1.5 max-w-[110px]"
                    label={`Progresso de ${roadmap.title}`}
                  />
                </td>
                <td className="tabular py-3.5 pr-4 text-[13px] text-muted">
                  {formatMinutesShort(progress.minutesStudied)}
                </td>
                <td className="py-3.5 text-right">
                  <button
                    type="button"
                    disabled={status.done || !nextLessonId}
                    onClick={() => nextLessonId && navigate(`/study/${nextLessonId}`)}
                    className={cx(
                      'inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors',
                      status.done
                        ? 'bg-sage-soft text-green-dark'
                        : nextLessonId
                          ? 'bg-sage-softer text-green-dark hover:bg-sage-soft'
                          : 'bg-black/[0.04] text-faint cursor-not-allowed',
                    )}
                  >
                    {status.label}
                    {!status.done && nextLessonId ? (
                      <ChevronRight size={14} aria-hidden="true" />
                    ) : null}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Mobile: cards com as mesmas informações */}
      <ul className="mt-5 flex flex-col gap-3 md:hidden">
        {rows.map(({ roadmap, progress, nextLessonId }) => {
          const status = statusOf(progress);
          const sage = roadmap.accent === 'sage';
          return (
            <li
              key={roadmap.id}
              className="rounded-[16px] border border-border-soft bg-white/70 p-4"
            >
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className={cx(
                    'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-[12px] font-semibold',
                    sage ? 'bg-sage-soft text-green-dark' : 'bg-pink-soft text-pink',
                  )}
                >
                  {roadmap.shortLabel}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-medium text-ink">{roadmap.title}</div>
                  <div className="truncate text-[12px] text-muted">{roadmap.subtitle}</div>
                </div>
                <span className="tabular text-[14px] text-ink">{progress.percent}%</span>
              </div>
              <ProgressBar
                value={progress.percent}
                tone={sage ? 'sage' : 'pink'}
                className="mt-3"
                label={`Progresso de ${roadmap.title}`}
              />
              <div className="mt-3 flex items-center justify-between">
                <span className="tabular text-[12px] text-muted">
                  Tempo: {formatMinutesShort(progress.minutesStudied)}
                </span>
                <button
                  type="button"
                  disabled={status.done || !nextLessonId}
                  onClick={() => nextLessonId && navigate(`/study/${nextLessonId}`)}
                  className={cx(
                    'inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-[13px] font-medium',
                    status.done
                      ? 'bg-sage-soft text-green-dark'
                      : nextLessonId
                        ? 'bg-sage-softer text-green-dark'
                        : 'bg-black/[0.04] text-faint',
                  )}
                >
                  {status.label}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

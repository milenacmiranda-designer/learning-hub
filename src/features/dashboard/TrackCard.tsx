/**
 * Card de trilha (Figma Mastery / Business English).
 *
 * O delta só aparece quando existe histórico anterior à janela de 7 dias.
 * Sem histórico, nada é exibido — nunca um número inventado.
 */

import { ArrowUpRight, Languages, Frame, BookMarked } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge, IconChip, ProgressBar, cx } from '@/components/ui';
import { RollingValue } from '@/components/ui/motion';
import RewardLine from '@/features/profile/RewardLine';
import type { RewardStatus } from '@/domain/profile';
import type { Roadmap, RoadmapProgress } from '@/domain/types';

function trackIcon(roadmap: Roadmap) {
  if (roadmap.id === 'figma') return <Frame size={20} strokeWidth={1.9} aria-hidden="true" />;
  if (roadmap.id === 'english') return <Languages size={20} strokeWidth={1.9} aria-hidden="true" />;
  return <BookMarked size={20} strokeWidth={1.9} aria-hidden="true" />;
}

export default function TrackCard({
  roadmap,
  progress,
  reward,
}: {
  roadmap: Roadmap;
  progress: RoadmapProgress;
  reward?: RewardStatus;
}) {
  const navigate = useNavigate();
  const sage = roadmap.accent === 'sage';
  const href = `/roadmaps/${roadmap.id}`;

  return (
    <article
      className={cx(
        'card-lift group relative rounded-[24px] border p-6 shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-raised)]',
        sage ? 'border-sage-soft bg-sage-softer' : 'border-pink-soft bg-pink-softer',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          {roadmap.id === 'english' ? (
            <span
              aria-hidden="true"
              className="icon-pop inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[12px] bg-pink-soft text-[13px] font-semibold text-pink"
            >
              EN
            </span>
          ) : (
            <IconChip tone={sage ? 'sage' : 'pink'} size={42} pop>
              {trackIcon(roadmap)}
            </IconChip>
          )}
          <h3 className="text-[18px] font-medium text-ink">
            <button
              type="button"
              onClick={() => navigate(href)}
              className="text-left after:absolute after:inset-0 after:content-['']"
            >
              {roadmap.title}
            </button>
          </h3>
        </div>

        <span
          aria-hidden="true"
          className="relative z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-white text-ink transition-colors group-hover:border-ink/25"
        >
          <ArrowUpRight size={16} strokeWidth={2} className="hover-up-right" />
        </span>
      </div>

      <div className="mt-5 flex items-center gap-2.5">
        <span className="tabular text-[34px] leading-none font-medium text-ink">
          <RollingValue value={`${progress.percent}%`} />
        </span>
        {progress.delta !== null && progress.delta > 0 ? (
          <Badge tone={sage ? 'sage' : 'pink'}>
            +{progress.delta}% <span className="sr-only">nos últimos 7 dias</span>
          </Badge>
        ) : null}
      </div>

      <div className="mt-4 flex items-center gap-4">
        <p className="shrink-0 text-[13px] text-muted">
          {progress.unitsCompleted} de {progress.totalUnits} {progress.unitLabel}{' '}
          {progress.unitLabel === 'módulos' ? 'concluídos' : 'concluídas'}
        </p>
        <ProgressBar
          value={progress.percent}
          tone={sage ? 'sage' : 'pink'}
          label={`Progresso de ${roadmap.title}`}
          className="min-w-[80px]"
        />
      </div>

      <RewardLine reward={reward} />
    </article>
  );
}

/**
 * Today's Study Plan — área principal de ação, coluna direita.
 *
 * A data por extenso aparece só aqui, logo abaixo do título. Os percentuais da
 * barra vêm do tempo planejado real, com arredondamento que fecha em 100.
 */

import { ArrowRight, CalendarCheck, FileText } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge, Card, CardHeader, Checkbox, Divider, EmptyState, Menu, cx, useToast } from '@/components/ui';
import { RollingValue, Strike } from '@/components/ui/motion';
import { formatLongDate } from '@/domain/dates';
import { nextUpLesson, type DayPlan } from '@/domain/metrics';
import { useStore } from '@/app/store';
import HardDayPanel from './HardDayPanel';

const SEGMENT_TONES = ['bg-pink-accent', 'bg-green-dark', 'bg-sage', 'bg-navy', 'bg-sage-soft'];

export default function TodayPlanCard({
  plan,
  onPlanDay,
  onOpenCalendar,
}: {
  plan: DayPlan;
  onPlanDay: () => void;
  onOpenCalendar: () => void;
}) {
  const navigate = useNavigate();
  const toggleLesson = useStore((s) => s.toggleLesson);
  const toast = useToast();

  const hasPlan = plan.items.length > 0;
  const hardDay = useStore(
    (s) =>
      s.profile.minimumMinutes !== null &&
      s.profile.hardDay === plan.date &&
      nextUpLesson(s) !== undefined,
  );

  return (
    <Card className="flex h-full flex-col p-6" aria-labelledby="today-plan-title">
      <CardHeader
        titleId="today-plan-title"
        icon={<CalendarCheck size={19} strokeWidth={2} aria-hidden="true" />}
        title="Today's Study Plan"
        subtitle={formatLongDate(plan.date)}
        action={
          <Menu
            label="Opções do plano de hoje"
            items={[
              { label: 'Planejar as próximas 2 semanas', onSelect: onPlanDay },
              { label: 'Abrir o calendário', onSelect: onOpenCalendar },
            ]}
          />
        }
      />

      <HardDayPanel />

      {hardDay ? null : hasPlan ? (
        <>
          {/* Distribuição do tempo por trilha */}
          <div className="mt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              {plan.distribution.map((slice) => (
                <span key={slice.roadmapId} className="text-[13px] text-ink">
                  {slice.label} <span className="tabular text-muted">{slice.percent}%</span>
                </span>
              ))}
            </div>

            <div
              className="wipe-in mt-3 flex h-2.5 w-full gap-1.5 overflow-hidden"
              role="img"
              aria-label={`Distribuição do tempo planejado: ${plan.distribution
                .map((s) => `${s.label} ${s.percent}%`)
                .join(', ')}`}
            >
              {plan.distribution.map((slice, i) => (
                <span
                  key={slice.roadmapId}
                  className={cx('rounded-full', SEGMENT_TONES[i % SEGMENT_TONES.length])}
                  style={{ width: `${slice.percent}%` }}
                />
              ))}
            </div>

            <p className="tabular mt-3 text-[13px] text-muted">
              {plan.totalMinutes} minutos planejados
            </p>
          </div>

          <Divider className="my-5" />

          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[16px] font-medium text-ink">Atividades de hoje</h3>
            <Badge tone="pink" className="tabular">
              <RollingValue value={`${plan.completedCount}/${plan.items.length}`} />
            </Badge>
          </div>

          <ul className="scroll-soft mt-3 flex-1 space-y-0.5 overflow-y-auto pr-1">
            {plan.items.map(({ entry, lesson, completed }) => {
              const sage = entry.roadmapId === 'figma';
              return (
                <li
                  key={entry.id}
                  className="flex items-center gap-3 rounded-[12px] py-2.5 pl-1 pr-1 transition-colors hover:bg-black/[0.02]"
                >
                  <span
                    aria-hidden="true"
                    className={cx(
                      'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]',
                      sage ? 'bg-sage-soft text-green-dark' : 'bg-pink-soft text-pink',
                    )}
                  >
                    <FileText size={16} strokeWidth={1.9} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => navigate(`/study/${lesson.id}`)}
                      className={cx(
                        'block w-full truncate text-left text-[14px] font-medium transition-colors hover:text-pink',
                        completed ? 'text-muted' : 'text-ink',
                      )}
                    >
                      <Strike done={completed}>{lesson.title}</Strike>
                    </button>
                    <p className="truncate text-[12px] text-muted">
                      {entry.roadmapId === 'figma' ? 'Figma' : entry.roadmapId === 'english' ? 'Inglês' : 'Trilha'}{' '}
                      · {entry.plannedMinutes} min
                    </p>
                  </div>

                  <Checkbox
                    checked={completed}
                    label={`Marcar ${lesson.title} como ${completed ? 'pendente' : 'concluída'}`}
                    onChange={() => {
                      toggleLesson(lesson.id);
                      toast(
                        completed
                          ? `${lesson.title} voltou para pendente.`
                          : `${lesson.title} concluída.`,
                        () => toggleLesson(lesson.id),
                      );
                    }}
                  />
                </li>
              );
            })}
          </ul>

          <div className="mt-5">
            <button
              type="button"
              onClick={onOpenCalendar}
              className="inline-flex items-center gap-2 text-[14px] font-medium text-green-dark transition-colors hover:text-pink"
            >
              Ver plano completo
              <ArrowRight size={16} strokeWidth={2} aria-hidden="true" className="hover-right" />
            </button>
          </div>
        </>
      ) : (
        <div className="mt-6 flex flex-1 flex-col justify-center">
          <EmptyState
            icon={<CalendarCheck size={26} strokeWidth={1.6} aria-hidden="true" />}
            title="Nenhuma atividade planejada para hoje"
            description="Monte um plano a partir das próximas atividades pendentes das suas trilhas, respeitando os dias e o tempo que você tem disponível."
            action={
              <button
                type="button"
                onClick={onPlanDay}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-green-deep px-5 text-[14px] font-medium text-white transition-colors hover:bg-green-dark"
              >
                Planejar meus estudos
              </button>
            }
          />
          <button
            type="button"
            onClick={onOpenCalendar}
            className="mt-5 inline-flex items-center gap-2 self-start text-[14px] font-medium text-green-dark transition-colors hover:text-pink"
          >
            Ver plano completo
            <ArrowRight size={16} strokeWidth={2} aria-hidden="true" className="hover-right" />
          </button>
        </div>
      )}
    </Card>
  );
}

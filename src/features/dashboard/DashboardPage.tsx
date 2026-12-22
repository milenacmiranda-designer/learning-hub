/**
 * Dashboard — composição aprovada.
 *
 * Desktop: duas colunas 65/35. A esquerda tem três linhas (Learning Progress;
 * dois cards de trilha; Focus Time + Roadmaps). A direita é o Today's Study
 * Plan, alinhado ao topo e acompanhando as três linhas.
 *
 * Mobile: uma coluna com o plano de hoje primeiro.
 */

import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, Play, Plus } from 'lucide-react';
import { useStore } from '@/app/store';
import { currentTurn, formatMinutes, greetingFor, todayKey } from '@/domain/dates';
import { currentStep, phraseAt, saveNextStep } from '@/domain/motivation';
import {
  activeRoadmaps,
  dayPlan,
  nextPendingLesson,
  computeKpis,
  roadmapProgress,
} from '@/domain/metrics';
import { RisingWords } from '@/components/ui/motion';
import { nextReward } from '@/domain/profile';
import type { UserState } from '@/domain/types';
import LearningProgressCard from './LearningProgressCard';
import TrackCard from './TrackCard';
import FocusTimeCard from '@/features/timer/FocusTimeCard';
import RoadmapsTableCard, { type RoadmapRow } from './RoadmapsTableCard';
import TodayPlanCard from './TodayPlanCard';
import AddRoadmapDialog from '@/features/roadmaps/AddRoadmapDialog';
import { useStartStudy } from '@/features/study/useStartStudy';
import StudyPeriodsDialog from '@/features/planning/StudyPeriodsDialog';

export default function DashboardPage() {
  const state = useStore((s) => s) as unknown as UserState;
  const navigate = useNavigate();
  const startStudy = useStartStudy();
  const [addOpen, setAddOpen] = useState(false);
  const [periodsOpen, setPeriodsOpen] = useState(false);

  const tz = state.settings.timezone;
  const today = todayKey(tz);

  // Escolhida uma vez por montagem: dentro da mesma visita a frase não muda a
  // cada render, só quando a usuária abre o dashboard de novo. Ler a posição
  // no render é inofensivo; quem avança é o efeito abaixo.
  const [step] = useState(currentStep);
  useEffect(() => saveNextStep(step), [step]);

  const kpis = useMemo(() => computeKpis(state), [state]);
  const plan = useMemo(() => dayPlan(state, today), [state, today]);
  const roadmaps = useMemo(() => activeRoadmaps(state), [state]);

  /**
   * Lembrete no turno que ela declarou render melhor. Só aparece quando há o
   * que fazer: avisar sobre um dia vazio seria cobrança, não ajuda.
   */
  const pendentesHoje = plan.items.filter((item) => !item.completed);
  const minutosPendentes = pendentesHoje.reduce((sum, item) => sum + item.entry.plannedMinutes, 0);
  const noHorario =
    state.profile.bestTime !== null &&
    state.profile.bestTime === currentTurn(tz) &&
    pendentesHoje.length > 0;


  // Os dois cards grandes são sempre Figma e inglês; trilhas próprias aparecem
  // na tabela abaixo, para não quebrar a composição aprovada.
  const featured = roadmaps.filter((r) => r.id === 'figma' || r.id === 'english');

  const rows: RoadmapRow[] = useMemo(
    () =>
      roadmaps.map((roadmap) => ({
        roadmap,
        progress: roadmapProgress(state, roadmap.id),
        nextLessonId: nextPendingLesson(state, roadmap.id)?.id ?? null,
      })),
    [roadmaps, state],
  );

  /**
   * Planejar passa pelo diálogo de períodos: antes de distribuir atividades,
   * a usuária vê de quando até quando e quanto por dia em cada trilha, e se
   * aquilo cabe. Distribuir quatorze dias às cegas escondia essa pergunta.
   */
  function handlePlanDays() {
    setPeriodsOpen(true);
  }

  return (
    <>
      {/* Hero */}
      <div
        className="enter mb-6 flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between"
        style={{ '--enter-delay': '0ms' } as CSSProperties}
      >
        <div className="min-w-0">
          <h1 className="text-[32px] leading-[1.1] font-medium tracking-[-0.02em] text-ink md:text-[40px]">
            {greetingFor(tz)}, {state.profile.displayName.trim() || state.settings.name}.
          </h1>
          <p className="mt-3 flex items-start gap-3 text-[15px] leading-relaxed text-muted md:text-[16px]">
            <span aria-hidden="true" className="quote-bar mt-1 h-[18px] w-[3px] shrink-0 rounded-full bg-pink" />
            <RisingWords text={phraseAt(step)} />
          </p>
          {noHorario ? (
            <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-sage-soft px-4 py-2 text-[13px] font-medium text-green-dark">
              É o seu horário de render: {pendentesHoje.length}{' '}
              {pendentesHoje.length === 1 ? 'atividade' : 'atividades'} e{' '}
              {formatMinutes(minutosPendentes)} à sua espera.
            </p>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex h-[52px] items-center gap-2 rounded-full border border-border bg-white px-6 text-[15px] font-medium text-ink shadow-[var(--shadow-float)] transition-[border-color,transform] duration-150 ease-out hover:border-ink/25 active:scale-[0.97]"
          >
            <Plus size={17} strokeWidth={2} aria-hidden="true" className="hover-turn" />
            Adicionar trilha
          </button>
          <button
            type="button"
            onClick={startStudy}
            className="inline-flex h-[52px] items-center gap-2.5 rounded-full bg-green-deep px-6 text-[15px] font-medium text-white shadow-[var(--shadow-float)] transition-[background-color,transform] duration-150 ease-out hover:bg-green-dark active:scale-[0.97]"
          >
            <Play size={16} strokeWidth={2} aria-hidden="true" />
            Iniciar estudo
            <ArrowUpRight size={16} strokeWidth={2} aria-hidden="true" className="hover-up-right" />
          </button>
        </div>
      </div>

      {/* Grade principal */}
      {/* items-stretch: a coluna direita acompanha a altura das três linhas da
          esquerda, como na referência, e a lista de atividades rola por dentro. */}
      <div className="grid grid-cols-1 items-stretch gap-5 desk:grid-cols-[minmax(0,65fr)_minmax(0,35fr)] desk:gap-6">
        {/* Plano de hoje vem primeiro no mobile, à direita no desktop */}
        <div className="enter order-1 min-h-0 desk:order-2" style={{ '--enter-delay': '40ms' } as CSSProperties}>
          <TodayPlanCard
            plan={plan}
            onPlanDay={handlePlanDays}
            onOpenCalendar={() => navigate('/calendar')}
          />
        </div>

        <div className="order-2 flex flex-col gap-5 desk:order-1 desk:gap-6">
          <div className="enter" style={{ '--enter-delay': '80ms' } as CSSProperties}>
          <LearningProgressCard
            kpis={kpis}
            periodLabel="Acumulado desde o início"
            onOpenProgress={() => navigate('/progress')}
          />
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 desk:gap-6">
            {featured.map((roadmap, i) => (
              <div
                key={roadmap.id}
                className="enter"
                style={{ '--enter-delay': `${120 + i * 40}ms` } as CSSProperties}
              >
                <TrackCard
                  roadmap={roadmap}
                  progress={roadmapProgress(state, roadmap.id)}
                  reward={nextReward(state, roadmap.id)}
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,35fr)_minmax(0,65fr)] desk:gap-6">
            <div className="enter" style={{ '--enter-delay': '200ms' } as CSSProperties}>
              <FocusTimeCard />
            </div>
            <div className="enter" style={{ '--enter-delay': '240ms' } as CSSProperties}>
              <RoadmapsTableCard rows={rows} onAdd={() => setAddOpen(true)} />
            </div>
          </div>
        </div>
      </div>

      <AddRoadmapDialog open={addOpen} onClose={() => setAddOpen(false)} />
      <StudyPeriodsDialog open={periodsOpen} onClose={() => setPeriodsOpen(false)} />
    </>
  );
}

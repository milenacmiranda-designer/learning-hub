/**
 * Lembretes locais.
 *
 * São calculados do próprio estado e mostrados dentro do app. Nenhuma
 * notificação do sistema operacional é prometida ou enviada.
 */

import { useMemo } from 'react';
import { useStore } from '@/app/store';
import { seed } from '@/domain/seed';
import { addDays, todayKey } from '@/domain/dates';
import { activeRoadmaps, findLesson } from '@/domain/metrics';
import { assessmentDue } from '@/domain/profile';
import type { UserState } from '@/domain/types';

export interface Reminder {
  id: string;
  kind: 'overdue' | 'review' | 'today' | 'assessment';
  title: string;
  detail: string;
  to?: string;
}

export function useReminders(): Reminder[] {
  const state = useStore((s) => s) as unknown as UserState;

  return useMemo(() => {
    const tz = state.settings.timezone;
    const today = todayKey(tz);
    const out: Reminder[] = [];

    // Atividades planejadas que passaram da data e seguem pendentes.
    const overdue = state.schedule.filter(
      (e) => e.date < today && state.progress[e.lessonId]?.status !== 'completed',
    );
    if (overdue.length) {
      out.push({
        id: 'overdue',
        kind: 'overdue',
        title: `${overdue.length} atividade${overdue.length > 1 ? 's' : ''} atrasada${overdue.length > 1 ? 's' : ''}`,
        detail: 'Continuam pendentes e não foram concluídas automaticamente. Remarque no calendário.',
        to: '/calendar',
      });
    }

    // Revisões de vocabulário vencidas.
    const due = Object.values(state.vocabulary).filter(
      (v) => v.nextReviewAt && v.nextReviewAt <= today && v.status !== 'mastered',
    );
    if (due.length) {
      out.push({
        id: 'reviews',
        kind: 'review',
        title: `${due.length} revisão${due.length > 1 ? 'ões' : ''} de vocabulário vencida${due.length > 1 ? 's' : ''}`,
        detail: 'A revisão espaçada funciona melhor no prazo. Abra os flashcards.',
        to: '/library',
      });
    }

    // Plano de hoje ainda aberto.
    const todayPending = state.schedule.filter(
      (e) => e.date === today && state.progress[e.lessonId]?.status !== 'completed',
    );
    if (todayPending.length) {
      const first = findLesson(state, todayPending[0]!.lessonId);
      out.push({
        id: 'today',
        kind: 'today',
        title: `${todayPending.length} atividade${todayPending.length > 1 ? 's' : ''} para hoje`,
        detail: first ? `Próxima: ${first.title}` : 'Abra o plano de hoje.',
        to: '/',
      });
    }

    // Autoavaliação do perfil com mais de 30 dias.
    for (const roadmap of activeRoadmaps(state)) {
      if (!assessmentDue(state, roadmap.id, today)) continue;
      out.push({
        id: `self-${roadmap.id}`,
        kind: 'assessment',
        title: `Como você está em ${roadmap.title}?`,
        detail: 'Faz um mês desde a sua última autoavaliação. Refaça para ver se mudou.',
        to: '/perfil',
      });
    }

    // Avaliação de inglês na semana que vem ou já disponível.
    const englishDone = seed.weeks
      .filter((w) => w.roadmapId === 'english')
      .filter((w) => w.sessionIds.every((id) => state.progress[id]?.status === 'completed')).length;
    const nextAssessment = seed.english.assessments.find(
      (a) => a.weekNumber !== null && a.weekNumber <= englishDone + 1 && a.weekNumber > englishDone,
    );
    if (nextAssessment) {
      out.push({
        id: nextAssessment.id,
        kind: 'assessment',
        title: `Avaliação da semana ${nextAssessment.weekNumber}`,
        detail: nextAssessment.activity,
        to: '/roadmaps/english',
      });
    }

    return out;
  }, [state]);
}

export { addDays };

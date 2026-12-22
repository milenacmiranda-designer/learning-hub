import { useNavigate } from 'react-router-dom';
import { useStore } from '@/app/store';
import { useToast } from '@/components/ui';
import { nextUpLesson } from '@/domain/metrics';
import type { UserState } from '@/domain/types';

/** Abre a próxima atividade pendente. Usado pelo dashboard e pelo menu rápido. */
export function useStartStudy(): () => void {
  const navigate = useNavigate();
  const toast = useToast();
  return () => {
    const state = useStore.getState();
    const { timer } = state;
    // Trocar a atividade zera o relógio. Com tempo correndo, ou pausado e ainda
    // não registrado, a sessão em curso fica e só a página abre.
    const unrecorded =
      timer.runningSince !== null ||
      (timer.accumulatedMs > 0 && (timer.recordedRunId === null || timer.recordedRunId !== timer.runId));
    const lesson = nextUpLesson(state as unknown as UserState);
    if (!lesson) {
      toast('Nenhuma atividade pendente. Planeje seus estudos para continuar.');
      return;
    }
    if (unrecorded) {
      toast('Você já tem uma sessão em andamento. Mantive o cronômetro como está.');
      navigate(`/study/${timer.lessonId ?? lesson.id}`);
      return;
    }
    state.attachTimer(lesson.id);
    navigate(`/study/${lesson.id}`);
  };
}

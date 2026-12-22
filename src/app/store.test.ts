/**
 * Comportamento do store, com foco nas regras que são fáceis de quebrar:
 * conclusão idempotente e cronômetro que não conta tempo duas vezes.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from './store';
import { createInitialState } from '@/storage/persist';
import { orderedLessons } from '@/domain/seed';

const lesson = orderedLessons('figma')[0]!;

function reset() {
  useStore.setState(createInitialState());
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-24T10:00:00Z'));
  reset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('conclusão de aula', () => {
  it('marca, desmarca e volta a marcar sem duplicar registro', () => {
    const { setLessonCompleted, toggleLesson } = useStore.getState();

    setLessonCompleted(lesson.id, true);
    expect(Object.keys(useStore.getState().progress)).toEqual([lesson.id]);

    toggleLesson(lesson.id);
    expect(useStore.getState().progress[lesson.id]).toBeUndefined();

    toggleLesson(lesson.id);
    expect(Object.keys(useStore.getState().progress)).toHaveLength(1);
  });

  it('não reescreve a data de conclusão ao marcar de novo', () => {
    useStore.getState().setLessonCompleted(lesson.id, true);
    const first = useStore.getState().progress[lesson.id]!.completedAt;

    vi.advanceTimersByTime(60_000);
    useStore.getState().setLessonCompleted(lesson.id, true);

    expect(useStore.getState().progress[lesson.id]!.completedAt).toBe(first);
  });

  it('ignora aula inexistente', () => {
    useStore.getState().setLessonCompleted('nao-existe', true);
    expect(useStore.getState().progress).toEqual({});
  });
});

describe('cronômetro', () => {
  it('não corre sozinho ao iniciar a aplicação', () => {
    expect(useStore.getState().timer.runningSince).toBeNull();
    expect(useStore.getState().sessions).toHaveLength(0);
  });

  it('registra uma única sessão ao completar a duração, mesmo com vários ticks', () => {
    const store = useStore.getState();
    store.attachTimer(lesson.id);
    store.setTimerDuration(25);
    useStore.getState().startTimer();

    vi.advanceTimersByTime(25 * 60_000 + 500);

    // o tick chama settleTimer repetidas vezes
    for (let i = 0; i < 10; i += 1) useStore.getState().settleTimer();

    const sessions = useStore.getState().sessions;
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.minutes).toBe(25);
    expect(sessions[0]!.lessonId).toBe(lesson.id);
    expect(sessions[0]!.roadmapId).toBe('figma');
  });

  it('não registra nada antes de completar a duração', () => {
    useStore.getState().setTimerDuration(25);
    useStore.getState().startTimer();
    vi.advanceTimersByTime(10 * 60_000);
    useStore.getState().settleTimer();
    expect(useStore.getState().sessions).toHaveLength(0);
  });

  it('mantém o tempo corrido ao pausar e retomar', () => {
    useStore.getState().setTimerDuration(25);
    useStore.getState().startTimer();
    vi.advanceTimersByTime(10 * 60_000);
    useStore.getState().pauseTimer();

    expect(useStore.getState().timer.accumulatedMs).toBe(10 * 60_000);
    expect(useStore.getState().timer.runningSince).toBeNull();

    // tempo passa enquanto está pausado e não deve contar
    vi.advanceTimersByTime(30 * 60_000);
    useStore.getState().startTimer();
    vi.advanceTimersByTime(15 * 60_000);
    useStore.getState().settleTimer();

    const sessions = useStore.getState().sessions;
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.minutes).toBe(25);
  });

  it('reiniciar descarta o tempo em vez de registrá-lo', () => {
    useStore.getState().setTimerDuration(25);
    useStore.getState().startTimer();
    vi.advanceTimersByTime(12 * 60_000);
    useStore.getState().resetTimer();

    expect(useStore.getState().sessions).toHaveLength(0);
    expect(useStore.getState().timer.accumulatedMs).toBe(0);
    expect(useStore.getState().timer.runId).toBeNull();
  });

  it('registra tempo parcial apenas por confirmação explícita, e só uma vez', () => {
    useStore.getState().attachTimer(lesson.id);
    useStore.getState().setTimerDuration(25);
    useStore.getState().startTimer();
    vi.advanceTimersByTime(12 * 60_000 + 30_000);
    useStore.getState().pauseTimer();

    useStore.getState().commitElapsed();
    useStore.getState().commitElapsed();

    const sessions = useStore.getState().sessions;
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.minutes).toBe(12); // arredonda para baixo, não inventa
    expect(sessions[0]!.source).toBe('timer');
  });

  it('não registra tempo parcial menor que um minuto', () => {
    useStore.getState().startTimer();
    vi.advanceTimersByTime(30_000);
    useStore.getState().pauseTimer();
    useStore.getState().commitElapsed();
    expect(useStore.getState().sessions).toHaveLength(0);
  });

  it('começa uma corrida nova depois que a anterior foi registrada', () => {
    useStore.getState().setTimerDuration(25);
    useStore.getState().startTimer();
    vi.advanceTimersByTime(25 * 60_000);
    useStore.getState().settleTimer();

    useStore.getState().startTimer();
    vi.advanceTimersByTime(25 * 60_000);
    useStore.getState().settleTimer();

    expect(useStore.getState().sessions).toHaveLength(2);
  });
});

describe('planejamento', () => {
  it('não agenda a mesma aula duas vezes no mesmo dia', () => {
    const { scheduleLesson } = useStore.getState();
    scheduleLesson(lesson.id, '2026-11-24');
    scheduleLesson(lesson.id, '2026-11-24');
    expect(useStore.getState().schedule).toHaveLength(1);
  });

  it('remarcar muda a data sem criar entrada nova', () => {
    useStore.getState().scheduleLesson(lesson.id, '2026-11-24');
    const entry = useStore.getState().schedule[0]!;
    useStore.getState().rescheduleEntry(entry.id, '2026-11-26');

    const schedule = useStore.getState().schedule;
    expect(schedule).toHaveLength(1);
    expect(schedule[0]!.date).toBe('2026-11-26');
  });

  it('limpar o planejamento futuro preserva o que já foi concluído', () => {
    const [a, b] = orderedLessons('english');
    useStore.getState().scheduleLesson(a!.id, '2026-11-25');
    useStore.getState().scheduleLesson(b!.id, '2026-11-26');
    useStore.getState().setLessonCompleted(b!.id, true);

    useStore.getState().clearPlanFrom('2026-11-25');

    const remaining = useStore.getState().schedule.map((e) => e.lessonId);
    expect(remaining).toEqual([b!.id]);
  });
});

describe('trilhas próprias', () => {
  it('cria trilha com atividades e entra nas métricas', () => {
    const id = useStore.getState().addRoadmap({
      title: 'Design Systems',
      subtitle: 'Estudo próprio',
      description: 'Tokens e governança',
      accent: 'navy',
      activities: [
        { title: 'Ler a spec', minutes: 45 },
        { title: 'Montar tokens', minutes: 60 },
      ],
      startDate: '2026-11-24',
    });

    const state = useStore.getState();
    expect(state.customRoadmaps.find((r) => r.id === id)).toBeDefined();
    expect(state.customLessons.filter((l) => l.roadmapId === id)).toHaveLength(2);
    expect(state.settings.roadmapStartDates[id]).toBe('2026-11-24');
  });
});

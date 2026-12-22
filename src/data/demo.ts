/**
 * Modo demonstração.
 *
 * Existe só para comparar a interface cheia com a referência aprovada. Os
 * dados são gerados aqui, nunca vêm de uso real, e a interface sempre exibe o
 * aviso de demonstração enquanto o modo está ligado. Sair restaura o estado
 * anterior a partir do backup.
 */

import type { ProgressRecord, StudySession, UserState } from '@/domain/types';
import { orderedLessons } from '@/domain/seed';
import { addDays, todayKey } from '@/domain/dates';

/** Gerador determinístico: a demo é sempre igual. */
function seededRandom(seed: number) {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

export function buildDemoState(base: UserState): UserState {
  const tz = base.settings.timezone;
  const today = todayKey(tz);
  const rand = seededRandom(20261124);

  const figma = orderedLessons('figma');
  const english = orderedLessons('english');

  // 24 aulas concluídas, distribuídas nos últimos 21 dias em 7 dias distintos.
  const completedFigma = figma.slice(0, 14);
  const completedEnglish = english.slice(0, 10);
  const completed = [...completedFigma, ...completedEnglish];

  const studyDayOffsets = [-20, -17, -13, -9, -6, -3, -1];
  const progress: Record<string, ProgressRecord> = {};
  const sessions: StudySession[] = [];

  completed.forEach((lesson, i) => {
    const offset = studyDayOffsets[i % studyDayOffsets.length]!;
    const day = addDays(today, offset);
    const hour = 8 + Math.floor(rand() * 8);
    const at = new Date(`${day}T${String(hour).padStart(2, '0')}:30:00`);
    progress[lesson.id] = {
      lessonId: lesson.id,
      roadmapId: lesson.roadmapId,
      status: 'completed',
      completedAt: at.toISOString(),
    };
  });

  // 12h de estudo: 24 sessões de 30 min, nos mesmos 7 dias.
  for (let i = 0; i < 24; i += 1) {
    const offset = studyDayOffsets[i % studyDayOffsets.length]!;
    const day = addDays(today, offset);
    const hour = 9 + (i % 6);
    const end = new Date(`${day}T${String(hour).padStart(2, '0')}:30:00`);
    const lesson = completed[i % completed.length]!;
    sessions.push({
      id: `demo-session-${i + 1}`,
      roadmapId: lesson.roadmapId,
      lessonId: lesson.id,
      startedAt: new Date(end.getTime() - 30 * 60_000).toISOString(),
      endedAt: end.toISOString(),
      minutes: 30,
      source: 'timer',
    });
  }

  // Plano de hoje: 6 atividades, 2 já concluídas — como na referência.
  const planLessons = [
    ...figma.filter((l) => !progress[l.id]).slice(0, 3),
    ...english.filter((l) => !progress[l.id]).slice(0, 3),
  ];
  const schedule = planLessons.map((lesson, i) => ({
    id: `demo-plan-${i + 1}`,
    date: today,
    lessonId: lesson.id,
    roadmapId: lesson.roadmapId,
    plannedMinutes: lesson.roadmapId === 'english' ? (i % 2 === 0 ? 15 : 10) : 25,
    createdAt: new Date(Date.now() + i).toISOString(),
  }));

  // marca as duas primeiras do plano como concluídas hoje
  for (const entry of schedule.slice(0, 2)) {
    progress[entry.lessonId] = {
      lessonId: entry.lessonId,
      roadmapId: entry.roadmapId,
      status: 'completed',
      completedAt: new Date().toISOString(),
    };
  }

  return {
    ...base,
    settings: { ...base.settings, demoMode: true },
    progress,
    sessions,
    schedule,
    notes: [
      {
        id: 'demo-note-1',
        createdAt: new Date(`${addDays(today, -3)}T19:00:00`).toISOString(),
        updatedAt: new Date(`${addDays(today, -3)}T19:00:00`).toISOString(),
        title: 'Dúvidas de Auto Layout',
        body: 'Revisar quando usar Fill vs Hug em listas aninhadas. Testar Layout Wrap no card de métricas.',
        roadmapId: 'figma',
        lessonId: null,
        links: [],
      attachments: [],
      tags: ['dúvida', 'auto-layout'],
      },
      {
        id: 'demo-note-2',
        createdAt: new Date(`${addDays(today, -1)}T20:10:00`).toISOString(),
        updatedAt: new Date(`${addDays(today, -1)}T20:10:00`).toISOString(),
        title: 'Erros recorrentes no speaking',
        body: 'Confundo "make" e "do" em collocations. Praticar: make a decision, do research.',
        roadmapId: 'english',
        lessonId: null,
        links: [],
      attachments: [],
      tags: ['erro', 'speaking'],
      },
    ],
    timer: { ...base.timer, runId: null, runningSince: null, accumulatedMs: 0, recordedRunId: null },
  };
}

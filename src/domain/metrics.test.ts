import { describe, expect, it } from 'vitest';
import { createInitialState } from '@/storage/persist';
import {
  buildPlan,
  computeKpis,
  computeStreak,
  dayPlan,
  nextPendingLesson,
  roadmapProgress,
} from './metrics';
import { orderedLessons } from './seed';
import { addDays, todayKey } from './dates';
import type { UserState } from './types';

const TZ = 'America/Fortaleza';

function stateWith(patch: Partial<UserState> = {}): UserState {
  const base = createInitialState();
  return { ...base, ...patch, settings: { ...base.settings, ...(patch.settings ?? {}) } };
}

function completedAt(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 86_400_000).toISOString();
}

describe('KPIs', () => {
  it('começa tudo em zero, sem inventar histórico', () => {
    const kpis = computeKpis(stateWith());
    expect(kpis).toEqual({ minutesStudied: 0, lessonsCompleted: 0, studyDays: 0 });
  });

  it('soma apenas minutos de sessões registradas', () => {
    const state = stateWith({
      sessions: [
        {
          id: 's1',
          roadmapId: 'figma',
          lessonId: null,
          startedAt: completedAt(1),
          endedAt: completedAt(1),
          minutes: 25,
          source: 'timer',
        },
        {
          id: 's2',
          roadmapId: 'english',
          lessonId: null,
          startedAt: completedAt(1),
          endedAt: completedAt(1),
          minutes: 35,
          source: 'manual',
        },
      ],
    });
    expect(computeKpis(state).minutesStudied).toBe(60);
  });

  it('conta dias distintos, não sessões', () => {
    const day = (d: number) => new Date(`2026-11-${String(d).padStart(2, '0')}T12:00:00Z`).toISOString();
    const state = stateWith({
      sessions: [1, 1, 2].map((d, i) => ({
        id: `s${i}`,
        roadmapId: null,
        lessonId: null,
        startedAt: day(d),
        endedAt: day(d),
        minutes: 30,
        source: 'timer' as const,
      })),
    });
    expect(computeKpis(state).studyDays).toBe(2);
  });

  it('conta a sequência de dias consecutivos terminando hoje', () => {
    const today = todayKey(TZ);
    const state = stateWith({
      sessions: [0, 1, 2].map((offset, i) => ({
        id: `s${i}`,
        roadmapId: null,
        lessonId: null,
        startedAt: `${addDays(today, -offset)}T12:00:00`,
        endedAt: `${addDays(today, -offset)}T12:30:00`,
        minutes: 30,
        source: 'timer' as const,
      })),
    });
    expect(computeStreak(state)).toBe(3);
  });
});

describe('progresso por trilha', () => {
  it('não mostra delta sem histórico anterior à janela de 7 dias', () => {
    const [first] = orderedLessons('figma');
    const state = stateWith({
      progress: {
        [first!.id]: {
          lessonId: first!.id,
          roadmapId: 'figma',
          status: 'completed',
          completedAt: completedAt(1),
        },
      },
    });
    expect(roadmapProgress(state, 'figma').delta).toBeNull();
  });

  it('mostra delta quando há conclusão mais antiga que a janela', () => {
    const lessons = orderedLessons('figma');
    const state = stateWith({
      progress: {
        [lessons[0]!.id]: {
          lessonId: lessons[0]!.id,
          roadmapId: 'figma',
          status: 'completed',
          completedAt: completedAt(30),
        },
        [lessons[1]!.id]: {
          lessonId: lessons[1]!.id,
          roadmapId: 'figma',
          status: 'completed',
          completedAt: completedAt(1),
        },
      },
    });
    const progress = roadmapProgress(state, 'figma');
    expect(progress.delta).not.toBeNull();
    expect(progress.delta!).toBeGreaterThan(0);
  });

  it('conta semanas no inglês e módulos no Figma', () => {
    const state = stateWith();
    expect(roadmapProgress(state, 'english').unitLabel).toBe('semanas');
    expect(roadmapProgress(state, 'english').totalUnits).toBe(16);
    expect(roadmapProgress(state, 'figma').unitLabel).toBe('módulos');
    expect(roadmapProgress(state, 'figma').totalUnits).toBe(8);
  });

  it('só conta a semana de inglês quando as cinco sessões terminam', () => {
    const week1 = orderedLessons('english').filter((l) => l.weekNumber === 1);
    const partial = stateWith({
      progress: Object.fromEntries(
        week1.slice(0, 4).map((l) => [
          l.id,
          { lessonId: l.id, roadmapId: 'english', status: 'completed' as const, completedAt: completedAt(1) },
        ]),
      ),
    });
    expect(roadmapProgress(partial, 'english').unitsCompleted).toBe(0);

    const full = stateWith({
      progress: Object.fromEntries(
        week1.map((l) => [
          l.id,
          { lessonId: l.id, roadmapId: 'english', status: 'completed' as const, completedAt: completedAt(1) },
        ]),
      ),
    });
    expect(roadmapProgress(full, 'english').unitsCompleted).toBe(1);
  });

  it('aponta a próxima pendente na ordem canônica', () => {
    const lessons = orderedLessons('english');
    const state = stateWith({
      progress: {
        [lessons[0]!.id]: {
          lessonId: lessons[0]!.id,
          roadmapId: 'english',
          status: 'completed',
          completedAt: completedAt(1),
        },
      },
    });
    expect(nextPendingLesson(state, 'english')?.id).toBe(lessons[1]!.id);
  });
});

describe('plano do dia', () => {
  const today = todayKey(TZ);

  function planned(minutes: number[]): UserState {
    const lessons = [...orderedLessons('figma').slice(0, 2), ...orderedLessons('english').slice(0, 2)];
    return stateWith({
      schedule: minutes.map((m, i) => ({
        id: `p${i}`,
        date: today,
        lessonId: lessons[i]!.id,
        roadmapId: lessons[i]!.roadmapId,
        plannedMinutes: m,
        createdAt: new Date(Date.now() + i).toISOString(),
      })),
    });
  }

  it('fica vazio quando nada foi planejado', () => {
    const plan = dayPlan(stateWith(), today);
    expect(plan.items).toHaveLength(0);
    expect(plan.totalMinutes).toBe(0);
    expect(plan.distribution).toHaveLength(0);
  });

  it('soma o tempo planejado real', () => {
    expect(dayPlan(planned([25, 25, 15, 10]), today).totalMinutes).toBe(75);
  });

  it('arredonda a distribuição de modo que feche exatamente em 100%', () => {
    for (const minutes of [
      [10, 10, 10],
      [25, 25, 15, 10],
      [7, 13, 31],
      [1, 1, 1],
    ]) {
      const plan = dayPlan(planned(minutes), today);
      const total = plan.distribution.reduce((s, d) => s + d.percent, 0);
      expect(total, JSON.stringify(minutes)).toBe(100);
    }
  });

  it('ignora entradas órfãs em vez de quebrar a tela', () => {
    const state = stateWith({
      schedule: [
        {
          id: 'p1',
          date: today,
          lessonId: 'aula-que-nao-existe',
          roadmapId: 'figma',
          plannedMinutes: 30,
          createdAt: new Date().toISOString(),
        },
      ],
    });
    expect(dayPlan(state, today).items).toHaveLength(0);
  });
});

describe('gerador de planejamento', () => {
  const today = todayKey(TZ);

  it('respeita o limite diário, só estourando quando uma única aula é maior que o dia', () => {
    const state = stateWith({ settings: { ...createInitialState().settings, dailyMinutes: 120 } });
    const entries = buildPlan(state, { from: today, days: 14 });
    const byDay = new Map<string, { minutes: number; count: number }>();
    for (const e of entries) {
      const current = byDay.get(e.date) ?? { minutes: 0, count: 0 };
      byDay.set(e.date, { minutes: current.minutes + e.plannedMinutes, count: current.count + 1 });
    }
    expect(byDay.size).toBeGreaterThan(0);
    for (const [date, day] of byDay) {
      if (day.minutes > 120) {
        expect(day.count, `${date} estourou o teto com mais de uma atividade`).toBe(1);
      }
    }
  });

  it('planeja apenas nos dias disponíveis', () => {
    const state = stateWith({
      settings: { ...createInitialState().settings, availableWeekdays: [2] }, // só terça
    });
    const entries = buildPlan(state, { from: today, days: 14 });
    for (const e of entries) {
      expect(new Date(`${e.date}T12:00:00`).getDay()).toBe(2);
    }
  });

  it('não replaneja o que já está agendado', () => {
    const first = orderedLessons('figma')[0]!;
    const state = stateWith({
      schedule: [
        {
          id: 'p1',
          date: today,
          lessonId: first.id,
          roadmapId: 'figma',
          plannedMinutes: first.estimatedMinutes,
          createdAt: new Date().toISOString(),
        },
      ],
    });
    const entries = buildPlan(state, { from: today, days: 7 });
    expect(entries.some((e) => e.lessonId === first.id)).toBe(false);
  });

  it('não planeja o que já foi concluído', () => {
    const first = orderedLessons('english')[0]!;
    const state = stateWith({
      progress: {
        [first.id]: {
          lessonId: first.id,
          roadmapId: 'english',
          status: 'completed',
          completedAt: completedAt(2),
        },
      },
    });
    const entries = buildPlan(state, { from: today, days: 7 });
    expect(entries.some((e) => e.lessonId === first.id)).toBe(false);
  });

  it('distribui entre as duas trilhas em vez de esvaziar uma primeiro', () => {
    const entries = buildPlan(stateWith(), { from: today, days: 7 });
    const roadmaps = new Set(entries.map((e) => e.roadmapId));
    expect(roadmaps.size).toBeGreaterThan(1);
  });
});

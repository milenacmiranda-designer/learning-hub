import { describe, expect, it } from 'vitest';

import { createInitialState } from '@/storage/persist';
import { addDays, todayKey, weekdayOf } from './dates';
import { buildPlan, outlookFor, planHorizonDays, remainingMinutesOf } from './metrics';
import type { StudyPeriod, UserState } from './types';

const TZ = 'America/Fortaleza';
const today = todayKey(TZ);

function stateWith(patch: Partial<UserState> = {}): UserState {
  const base = createInitialState();
  return { ...base, ...patch, settings: { ...base.settings, ...(patch.settings ?? {}) } };
}

function period(patch: Partial<StudyPeriod> = {}): StudyPeriod {
  return {
    id: 'p1',
    roadmapId: 'english',
    from: today,
    to: addDays(today, 13),
    minutesPerDay: 90,
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    createdAt: new Date().toISOString(),
    ...patch,
  };
}

describe('orçamento por trilha', () => {
  it('a trilha com período usa o tempo dela, não o global', () => {
    const state = stateWith({
      settings: { ...createInitialState().settings, dailyMinutes: 30, availableWeekdays: [] },
      studyPeriods: [period({ minutesPerDay: 90 })],
    });

    const entries = buildPlan(state, { from: today, days: 1 });
    const english = entries.filter((e) => e.roadmapId === 'english');
    const minutes = english.reduce((a, e) => a + e.plannedMinutes, 0);

    expect(english.length).toBeGreaterThan(0);
    // Passou dos 30 minutos globais porque o período reservou 90 só para ela.
    expect(minutes).toBeGreaterThan(30);
    expect(minutes).toBeLessThanOrEqual(90);
  });

  it('as duas trilhas somam no mesmo dia em vez de disputar', () => {
    const state = stateWith({
      settings: { ...createInitialState().settings, dailyMinutes: 60, availableWeekdays: [] },
      studyPeriods: [period({ minutesPerDay: 90 })],
    });

    const day = buildPlan(state, { from: today, days: 1 });
    const english = day.filter((e) => e.roadmapId === 'english');
    const figma = day.filter((e) => e.roadmapId === 'figma');

    expect(english.length).toBeGreaterThan(0);
    expect(figma.length).toBeGreaterThan(0); // continua no orçamento global
  });

  it('trilha sem período nenhum mantém o comportamento antigo', () => {
    const base = stateWith({
      settings: { ...createInitialState().settings, dailyMinutes: 120, availableWeekdays: [] },
    });
    const entries = buildPlan(base, { from: today, days: 3 });
    const byDay = new Map<string, number>();
    for (const e of entries) byDay.set(e.date, (byDay.get(e.date) ?? 0) + e.plannedMinutes);
    for (const [, minutes] of byDay) expect(minutes).toBeLessThanOrEqual(240);
  });

  it('respeita os dias da semana do próprio período', () => {
    const onlyTuesday = period({ weekdays: [2], minutesPerDay: 120 });
    const state = stateWith({
      settings: { ...createInitialState().settings, availableWeekdays: [] },
      studyPeriods: [onlyTuesday],
    });

    const english = buildPlan(state, { from: today, days: 21 }).filter(
      (e) => e.roadmapId === 'english',
    );
    expect(english.length).toBeGreaterThan(0);
    for (const e of english) expect(weekdayOf(e.date)).toBe(2);
  });
});

describe('projeção do período', () => {
  it('diz que não cabe e em que dia realmente termina', () => {
    const p = period({ minutesPerDay: 90, to: addDays(today, 13) });
    const state = stateWith({ studyPeriods: [p] });
    const outlook = outlookFor(state, p);

    expect(outlook.fits).toBe(false);
    expect(outlook.lessonsInside).toBeGreaterThan(0);
    expect(outlook.lessonsInside).toBeLessThan(outlook.remainingLessons);
    expect(outlook.projectedEnd).not.toBeNull();
    expect(outlook.projectedEnd! > p.to).toBe(true);
    expect(outlook.daysBeyond).toBeGreaterThan(0);
    // Nada é cortado em silêncio: a projeção cobre todas as pendentes.
    expect(outlook.remainingMinutes).toBe(remainingMinutesOf(state, 'english'));
  });

  it('o minutos-por-dia necessário fecharia a trilha dentro do prazo', () => {
    const p = period({ minutesPerDay: 90, to: addDays(today, 13) });
    const state = stateWith({ studyPeriods: [p] });
    const outlook = outlookFor(state, p);

    expect(outlook.neededMinutesPerDay).not.toBeNull();
    expect(outlook.neededMinutesPerDay! * outlook.availableDays).toBeGreaterThanOrEqual(
      outlook.remainingMinutes,
    );
    expect(outlook.neededMinutesPerDay!).toBeGreaterThan(p.minutesPerDay);
  });

  it('quando cabe, não há dias além nem minutos extras exigidos', () => {
    const p = period({ minutesPerDay: 600, to: addDays(today, 400) });
    const state = stateWith({ studyPeriods: [p] });
    const outlook = outlookFor(state, p);

    expect(outlook.fits).toBe(true);
    expect(outlook.daysBeyond).toBe(0);
    expect(outlook.neededMinutesPerDay).toBeNull();
  });

  it('não agenda a trilha antes do início do período', () => {
    const future = period({ from: addDays(today, 7), to: addDays(today, 30) });
    const state = stateWith({
      settings: { ...createInitialState().settings, availableWeekdays: [] },
      studyPeriods: [future],
    });

    const english = buildPlan(state, { from: today, days: 7 }).filter(
      (e) => e.roadmapId === 'english',
    );
    // Uma semana inteira antes do início, e nenhuma atividade de inglês:
    // período também diz quando a trilha NÃO acontece.
    expect(english).toEqual([]);
  });

  it('a pausa entre dois períodos é respeitada', () => {
    const first = period({ id: 'p1', from: today, to: addDays(today, 2) });
    const pause = period({ id: 'p2', from: addDays(today, 10), to: addDays(today, 20) });
    const state = stateWith({
      settings: { ...createInitialState().settings, availableWeekdays: [] },
      studyPeriods: [first, pause],
    });

    const dates = buildPlan(state, { from: today, days: 10 })
      .filter((e) => e.roadmapId === 'english')
      .map((e) => e.date);

    for (const d of dates) {
      const naPausa = d > first.to && d < pause.from;
      expect(naPausa, `${d} caiu dentro da pausa`).toBe(false);
    }
  });

  it('para no dia final: o plano não passa do compromisso', () => {
    const p = period({ to: addDays(today, 2), minutesPerDay: 90 });
    const state = stateWith({
      settings: { ...createInitialState().settings, availableWeekdays: [] },
      studyPeriods: [p],
    });

    const english = buildPlan(state, { from: today, days: 60 }).filter(
      (e) => e.roadmapId === 'english',
    );

    expect(english.length).toBeGreaterThan(0);
    for (const e of english) expect(e.date <= p.to).toBe(true);
  });

  it('o que sobrou continua pendente, não é descartado', () => {
    const p = period({ to: addDays(today, 2), minutesPerDay: 90 });
    const state = stateWith({ studyPeriods: [p] });

    const agendadas = buildPlan(state, { from: today, days: 60 }).filter(
      (e) => e.roadmapId === 'english',
    ).length;
    const outlook = outlookFor(state, p);

    // O plano cobre pouco, mas a projeção enxerga a trilha inteira e aponta
    // uma data real de término lá na frente.
    expect(agendadas).toBeLessThan(outlook.remainingLessons);
    expect(outlook.projectedEnd! > p.to).toBe(true);
  });

  it('trilha sem período não é esticada pelo período da outra', () => {
    const longo = period({ to: addDays(today, 120), minutesPerDay: 90 });
    const state = stateWith({
      settings: { ...createInitialState().settings, availableWeekdays: [] },
      studyPeriods: [longo],
    });

    const figma = buildPlan(state, { from: today, days: 121, sharedDays: 14 }).filter(
      (e) => e.roadmapId === 'figma',
    );

    expect(figma.length).toBeGreaterThan(0);
    for (const e of figma) expect(e.date <= addDays(today, 13)).toBe(true);
  });

  it('o horizonte do plano cobre o último dia do período, e não mais', () => {
    const p = period({ to: addDays(today, 45) });
    const state = stateWith({ studyPeriods: [p] });
    const days = planHorizonDays(state, today);

    expect(addDays(today, days - 1)).toBe(p.to);
  });

  it('sem período nenhum, o horizonte continua sendo o padrão de duas semanas', () => {
    expect(planHorizonDays(stateWith(), today)).toBe(14);
  });
});

import { describe, expect, it } from 'vitest';

import { createInitialState } from '@/storage/persist';
import { kpisInRange, computeKpis } from './metrics';
import type { UserState } from './types';

/** Estado com sessões em datas conhecidas, no fuso padrão (UTC-3). */
function stateWith(dias: { iso: string; minutes: number }[]): UserState {
  const base = createInitialState();
  return {
    ...base,
    sessions: dias.map((d, i) => ({
      id: `s${i}`,
      lessonId: null,
      roadmapId: 'english',
      minutes: d.minutes,
      startedAt: d.iso,
      endedAt: d.iso,
      source: 'timer' as const,
    })),
  };
}

describe('relatório por período', () => {
  it('soma só o que caiu dentro do intervalo', () => {
    const state = stateWith([
      { iso: '2026-12-01T13:00:00Z', minutes: 60 },
      { iso: '2026-12-05T13:00:00Z', minutes: 30 },
      { iso: '2026-12-20T13:00:00Z', minutes: 90 },
    ]);

    const kpis = kpisInRange(state, '2026-12-01', '2026-12-10');
    expect(kpis.minutesStudied).toBe(90);
    expect(kpis.studyDays).toBe(2);
  });

  it('inclui os dois extremos do intervalo', () => {
    const state = stateWith([
      { iso: '2026-12-01T13:00:00Z', minutes: 10 },
      { iso: '2026-12-10T13:00:00Z', minutes: 10 },
    ]);

    expect(kpisInRange(state, '2026-12-01', '2026-12-10').minutesStudied).toBe(20);
    expect(kpisInRange(state, '2026-12-02', '2026-12-09').minutesStudied).toBe(0);
  });

  it('respeita o fuso da usuária na hora de decidir o dia', () => {
    // 01h30 UTC de 09/12 ainda é 22h30 de 08/12 em Fortaleza.
    const state = stateWith([{ iso: '2026-12-09T01:30:00Z', minutes: 45 }]);

    expect(kpisInRange(state, '2026-12-08', '2026-12-08').minutesStudied).toBe(45);
    expect(kpisInRange(state, '2026-12-09', '2026-12-09').minutesStudied).toBe(0);
  });

  it('o intervalo que cobre tudo bate com o acumulado de sempre', () => {
    const state = stateWith([
      { iso: '2026-11-02T13:00:00Z', minutes: 25 },
      { iso: '2026-12-02T13:00:00Z', minutes: 35 },
    ]);

    expect(kpisInRange(state, '2026-01-01', '2026-12-31')).toEqual(computeKpis(state));
  });

  it('período sem nada devolve zeros, não erro', () => {
    const kpis = kpisInRange(stateWith([]), '2026-12-01', '2026-12-31');
    expect(kpis).toEqual({ minutesStudied: 0, lessonsCompleted: 0, studyDays: 0 });
  });
});

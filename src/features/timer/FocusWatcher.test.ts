import { describe, expect, it } from 'vitest';
import type { TimerState } from '@/domain/types';
import { justFinished } from './FocusWatcher';

const done: TimerState = {
  lessonId: null,
  roadmapId: null,
  durationMinutes: 25,
  runId: 'a',
  startedAt: null,
  runningSince: null,
  accumulatedMs: 25 * 60_000,
  recordedRunId: 'a',
};

describe('aviso de fim do Focus Time', () => {
  it('avisa quando a corrida em andamento completa a duração', () => {
    expect(justFinished('a', done)).toBe(true);
  });
  it('não repete ao abrir o app com uma sessão que já tinha terminado', () => {
    expect(justFinished(null, done)).toBe(false);
  });
  it('não avisa ao pausar, reiniciar ou registrar tempo parcial', () => {
    expect(justFinished('a', { ...done, recordedRunId: null, accumulatedMs: 60_000 })).toBe(false);
    expect(justFinished('a', { ...done, runId: null, recordedRunId: null })).toBe(false);
    expect(justFinished('a', { ...done, accumulatedMs: 60_000 })).toBe(false);
  });
});

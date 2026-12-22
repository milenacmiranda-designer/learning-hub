import { describe, expect, it } from 'vitest';
import {
  endTimeLabel,
  minutesToPx,
  pxToMinutes,
  releaseMinutes,
  RULER_PRESETS,
  RULER_TICKS,
  rubberBand,
  snapMinutes,
  TICK_PX,
} from './durationScale';

describe('régua de duração', () => {
  it('vai de 5 a 120 minutos e contém todos os atalhos', () => {
    expect(RULER_TICKS[0]).toBe(5);
    expect(RULER_TICKS.at(-1)).toBe(120);
    expect(RULER_PRESETS.every((m) => RULER_TICKS.includes(m))).toBe(true);
  });

  it('encaixa valores fora do passo e fora da faixa', () => {
    expect(snapMinutes(22)).toBe(20);
    expect(snapMinutes(23)).toBe(25);
    expect(snapMinutes(1)).toBe(5);
    expect(snapMinutes(240)).toBe(120);
  });

  it('converte minuto em posição e volta ao mesmo minuto', () => {
    for (const m of RULER_TICKS) expect(pxToMinutes(minutesToPx(m))).toBe(m);
  });

  it('soltar parado fica no traço; soltar com embalo vai além', () => {
    const at25 = minutesToPx(25);
    expect(releaseMinutes(at25, 0)).toBe(25);
    expect(releaseMinutes(at25, 600)).toBeGreaterThan(40);
    expect(releaseMinutes(at25, -600)).toBe(5);
    expect(releaseMinutes(at25, 99_999)).toBe(120);
  });

  it('resiste nas pontas sem interferir no meio', () => {
    expect(rubberBand(-50)).toBe(-10);
    expect(rubberBand(TICK_PX)).toBe(TICK_PX);
    expect(rubberBand(minutesToPx(120) + 50)).toBe(minutesToPx(120) + 10);
  });

  it('calcula o término no fuso da usuária, inclusive virando o dia', () => {
    expect(endTimeLabel(new Date('2026-12-15T18:00:00Z'), 40, 'America/Fortaleza')).toBe('15:40');
    expect(endTimeLabel(new Date('2026-12-16T02:50:00Z'), 25, 'America/Fortaleza')).toBe('00:15');
  });
});

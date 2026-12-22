import { describe, expect, it } from 'vitest';
import { applyReview, emptyRecord, isDue, INTERVALS } from './review';
import { addDays, todayKey } from './dates';
import type { VocabRecord } from './types';

const TZ = 'America/Fortaleza';

describe('revisão espaçada', () => {
  it('agenda a primeira revisão para o dia seguinte', () => {
    const record = applyReview(emptyRecord('v1'), true, TZ);
    expect(record.nextReviewAt).toBe(addDays(todayKey(TZ), INTERVALS[0]!));
    expect(record.hits).toBe(1);
  });

  it('avança pelos intervalos 1, 3, 7, 14 e 30 a cada acerto', () => {
    let record = emptyRecord('v1');
    const seen: number[] = [];
    for (let i = 0; i < INTERVALS.length; i += 1) {
      record = applyReview(record, true, TZ);
      const days = Math.round(
        (new Date(`${record.nextReviewAt}T00:00:00`).getTime() -
          new Date(`${todayKey(TZ)}T00:00:00`).getTime()) /
          86_400_000,
      );
      seen.push(days);
    }
    expect(seen).toEqual(INTERVALS);
  });

  it('recua um passo ao errar, sem zerar tudo', () => {
    let record = emptyRecord('v1');
    record = applyReview(record, true, TZ);
    record = applyReview(record, true, TZ);
    expect(record.streak).toBe(2);

    record = applyReview(record, false, TZ);
    expect(record.streak).toBe(1);
    expect(record.misses).toBe(1);
    expect(record.nextReviewAt).toBe(addDays(todayKey(TZ), 1));
  });

  it('não marca domínio sem frase própria registrada', () => {
    let record = emptyRecord('v1');
    for (let i = 0; i < INTERVALS.length + 2; i += 1) record = applyReview(record, true, TZ);
    expect(record.status).toBe('review');

    let withSentence: VocabRecord = {
      ...emptyRecord('v2'),
      ownSentence: 'I follow up with the team.',
    };
    for (let i = 0; i < INTERVALS.length; i += 1) withSentence = applyReview(withSentence, true, TZ);
    expect(withSentence.status).toBe('mastered');
  });

  it('considera vencida apenas a revisão com data no passado ou hoje', () => {
    const today = todayKey(TZ);
    expect(isDue({ ...emptyRecord('v1'), nextReviewAt: today }, TZ)).toBe(true);
    expect(isDue({ ...emptyRecord('v1'), nextReviewAt: addDays(today, -1) }, TZ)).toBe(true);
    expect(isDue({ ...emptyRecord('v1'), nextReviewAt: addDays(today, 1) }, TZ)).toBe(false);
    expect(isDue(undefined, TZ)).toBe(false);
  });
});

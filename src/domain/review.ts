/**
 * Revisão espaçada do vocabulário.
 *
 * Intervalos vindos do roadmap: 1, 3, 7, 14 e 30 dias. Um erro recua um passo
 * na escala em vez de zerar tudo. Abrir ou clicar não é evidência de domínio:
 * só vira "mastered" quando a usuária acerta a revisão depois de registrar uma
 * frase própria.
 */

import type { VocabRecord, VocabStatus } from './types';
import { addDays, todayKey } from './dates';

export const INTERVALS = [1, 3, 7, 14, 30];

export function emptyRecord(id: string): VocabRecord {
  return {
    id,
    status: 'new',
    streak: 0,
    hits: 0,
    misses: 0,
    lastReviewedAt: null,
    nextReviewAt: null,
    favorite: false,
  };
}

function statusFor(streak: number, hasOwnSentence: boolean): VocabStatus {
  if (streak === 0) return 'learning';
  if (streak >= INTERVALS.length && hasOwnSentence) return 'mastered';
  return 'review';
}

/** Aplica o resultado de uma revisão e devolve o registro atualizado. */
export function applyReview(
  record: VocabRecord,
  correct: boolean,
  timezone: string,
): VocabRecord {
  const today = todayKey(timezone);
  const nextStreak = correct
    ? Math.min(record.streak + 1, INTERVALS.length)
    : Math.max(0, record.streak - 1);

  // O intervalo é escolhido pelo streak ANTES do acerto: a primeira revisão
  // correta cai em 1 dia, a segunda em 3, e assim por diante.
  const intervalIndex = Math.min(record.streak, INTERVALS.length - 1);
  const interval = correct ? INTERVALS[intervalIndex]! : 1;

  return {
    ...record,
    streak: nextStreak,
    hits: record.hits + (correct ? 1 : 0),
    misses: record.misses + (correct ? 0 : 1),
    lastReviewedAt: new Date().toISOString(),
    nextReviewAt: addDays(today, interval),
    status: statusFor(nextStreak, Boolean(record.ownSentence?.trim())),
  };
}

export function isDue(record: VocabRecord | undefined, timezone: string): boolean {
  if (!record || !record.nextReviewAt) return false;
  return record.nextReviewAt <= todayKey(timezone);
}

export const STATUS_LABEL: Record<VocabStatus, string> = {
  new: 'Novo',
  learning: 'Em aprendizado',
  review: 'Em revisão',
  mastered: 'Domínio',
};

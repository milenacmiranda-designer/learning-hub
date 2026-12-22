/**
 * Contas da régua de duração, separadas do componente para serem testáveis.
 * Posição é sempre em pixels a partir do mínimo; a régua anda ao contrário.
 */

export const RULER_MIN = 5;
export const RULER_MAX = 120;
export const RULER_STEP = 5;
/** Distância entre dois traços. */
export const TICK_PX = 18;
export const RULER_PRESETS = [15, 25, 45, 60];

const MAX_PX = ((RULER_MAX - RULER_MIN) / RULER_STEP) * TICK_PX;
/** Quanto da velocidade ao soltar vira distância, em segundos. */
const MOMENTUM_S = 0.16;

export const RULER_TICKS = Array.from(
  { length: (RULER_MAX - RULER_MIN) / RULER_STEP + 1 },
  (_, i) => RULER_MIN + i * RULER_STEP,
);

/** Minuto válido mais próximo: múltiplo de 5, entre 5 e 120. */
export function snapMinutes(minutes: number): number {
  const snapped = Math.round(minutes / RULER_STEP) * RULER_STEP;
  return Math.max(RULER_MIN, Math.min(RULER_MAX, snapped));
}

export function minutesToPx(minutes: number): number {
  return ((minutes - RULER_MIN) / RULER_STEP) * TICK_PX;
}

export function pxToMinutes(px: number): number {
  return snapMinutes(RULER_MIN + (px / TICK_PX) * RULER_STEP);
}

/** Onde a régua para ao soltar, contando o embalo (px por segundo). */
export function releaseMinutes(px: number, velocity: number): number {
  return pxToMinutes(px + velocity * MOMENTUM_S);
}

/** Passou da ponta: anda só um quinto do arrasto, em vez de travar seco. */
export function rubberBand(px: number): number {
  if (px < 0) return px * 0.2;
  if (px > MAX_PX) return MAX_PX + (px - MAX_PX) * 0.2;
  return px;
}

/** Horário em que a sessão termina se começar agora, ex.: "15:40". */
export function endTimeLabel(now: Date, minutes: number, timezone: string): string {
  const end = new Date(now.getTime() + minutes * 60_000);
  const options = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const;
  try {
    return new Intl.DateTimeFormat('pt-BR', { ...options, timeZone: timezone }).format(end);
  } catch {
    return new Intl.DateTimeFormat('pt-BR', options).format(end);
  }
}

/**
 * Cronômetro baseado em timestamps, não em contagem de ticks.
 *
 * Isso resolve três problemas de uma vez: recarregar a página não perde o
 * tempo corrido, a aba em segundo plano (onde o navegador estrangula
 * setInterval) continua correta, e a sessão é registrada uma única vez porque
 * quem decide isso é o store, não o intervalo.
 */

import { useEffect, useState } from 'react';
import { useStore } from '@/app/store';

export interface TimerView {
  running: boolean;
  elapsedMs: number;
  totalMs: number;
  remainingMs: number;
  /** 0 a 1, para o anel de progresso. */
  fraction: number;
  finished: boolean;
  hasElapsed: boolean;
}

export function useTimer(): TimerView {
  const timer = useStore((s) => s.timer);
  const settleTimer = useStore((s) => s.settleTimer);
  const [, tick] = useState(0);

  useEffect(() => {
    if (!timer.runningSince) return;
    const id = window.setInterval(() => {
      settleTimer();
      tick((n) => n + 1);
    }, 250);
    const onVisible = () => {
      settleTimer();
      tick((n) => n + 1);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [timer.runningSince, settleTimer]);

  const totalMs = timer.durationMinutes * 60_000;
  const liveMs = timer.runningSince ? Date.now() - Date.parse(timer.runningSince) : 0;
  const elapsedMs = Math.min(totalMs, timer.accumulatedMs + Math.max(0, liveMs));
  const remainingMs = Math.max(0, totalMs - elapsedMs);

  return {
    running: Boolean(timer.runningSince),
    elapsedMs,
    totalMs,
    remainingMs,
    fraction: totalMs ? elapsedMs / totalMs : 0,
    finished: remainingMs === 0 && elapsedMs > 0,
    hasElapsed: elapsedMs >= 60_000,
  };
}

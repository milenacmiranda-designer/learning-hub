/**
 * Fim do Focus Time, em qualquer tela: toca o sininho, avisa e oferece uma
 * pausa de 5 minutos. No fim da pausa, toca de novo e chama de volta.
 *
 * A pausa não é estudo: não entra no histórico nem é salva, então recarregar a
 * página a encerra.
 */

import { useEffect, useRef, useState } from 'react';
import { BellRing, Coffee, X } from 'lucide-react';
import { useStore } from '@/app/store';
import { Button, IconButton, Modal } from '@/components/ui';
import { formatClock } from '@/domain/dates';
import type { TimerState } from '@/domain/types';
import { setAlarm } from './alarm';
import { playChime, primeChime } from './chime';
import { useTimer } from './useTimer';

export const BREAK_MINUTES = 5;

/** A corrida `runId`, que estava em andamento, acabou de completar a duração? */
export function justFinished(runId: string | null, timer: TimerState): boolean {
  return (
    runId !== null &&
    timer.runId === runId &&
    timer.recordedRunId === runId &&
    timer.runningSince === null &&
    timer.accumulatedMs >= timer.durationMinutes * 60_000
  );
}

export default function FocusWatcher() {
  const timer = useStore((s) => s.timer);
  const start = useStore((s) => s.startTimer);
  const settle = useStore((s) => s.settleTimer);
  useTimer(); // mantém o relógio andando fora do dashboard

  const [notice, setNotice] = useState<'focus' | 'break' | null>(null);
  // O texto continua o mesmo enquanto o diálogo se fecha.
  const [content, setContent] = useState<'focus' | 'break'>('focus');
  const [breakEnd, setBreakEnd] = useState<number | null>(null);

  const announce = (what: 'focus' | 'break') => {
    playChime();
    setContent(what);
    setNotice(what);
  };

  useEffect(primeChime, []);

  const { runningSince, accumulatedMs, durationMinutes } = timer;
  useEffect(() => {
    if (!runningSince) return;
    const left = durationMinutes * 60_000 - accumulatedMs - (Date.now() - Date.parse(runningSince));
    // Uma folga, para o store já encontrar a duração completa.
    return setAlarm(left + 20, settle);
  }, [runningSince, accumulatedMs, durationMinutes, settle]);

  const running = useRef<string | null>(null);
  useEffect(() => {
    if (timer.runningSince) {
      running.current = timer.runId;
      // Voltou a estudar: a pausa e o aviso anterior perdem o sentido.
      setBreakEnd(null);
      setNotice(null);
      return;
    }
    if (justFinished(running.current, timer)) announce('focus');
    running.current = null;
  }, [timer]);

  useEffect(() => {
    if (breakEnd === null) return;
    return setAlarm(breakEnd - Date.now(), () => {
      setBreakEnd(null);
      announce('break');
    });
  }, [breakEnd]);

  const close = () => setNotice(null);
  const isFocus = content === 'focus';

  return (
    <>
      {breakEnd !== null ? <BreakClock end={breakEnd} onStop={() => setBreakEnd(null)} /> : null}
      <Modal
        open={notice !== null}
        onClose={close}
        width={440}
        title={isFocus ? 'Focus Time concluído!' : 'A pausa acabou'}
        description={
          isFocus
            ? `Sessão de ${timer.durationMinutes} min registrada no seu histórico.`
            : `Que tal mais ${timer.durationMinutes} min de foco?`
        }
        footer={
          <>
            <Button onClick={close}>Agora não</Button>
            {isFocus ? (
              <Button
                variant="primary"
                onClick={() => {
                  setBreakEnd(Date.now() + BREAK_MINUTES * 60_000);
                  close();
                }}
              >
                Começar a pausa
              </Button>
            ) : (
              <Button
                variant="primary"
                onClick={() => {
                  start();
                  close();
                }}
              >
                Voltar ao foco
              </Button>
            )}
          </>
        }
      >
        <div className="flex items-start gap-3 rounded-[16px] bg-pink-softer p-5">
          {isFocus ? (
            <Coffee size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-pink" />
          ) : (
            <BellRing size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-pink" />
          )}
          <div className="min-w-0">
            <p className="text-[17px] font-medium text-ink">
              {isFocus ? `Faça uma pausa de ${BREAK_MINUTES} minutos` : 'Hora de voltar'}
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">
              {isFocus
                ? 'Levante, beba água, olhe para longe da tela. Eu aviso quando acabar.'
                : 'O cronômetro só começa quando você tocar em voltar.'}
            </p>
          </div>
        </div>
      </Modal>
    </>
  );
}

/** Contagem da pausa, no canto, sem bloquear a página. */
function BreakClock({ end, onStop }: { end: number; onStop: () => void }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 250);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div
      role="group"
      aria-label="Pausa em andamento"
      className="no-print fixed bottom-5 left-5 z-40 flex items-center gap-3 rounded-full border border-border bg-white py-2 pl-5 pr-2 shadow-[var(--shadow-raised)]"
    >
      <Coffee size={18} aria-hidden="true" className="text-pink" />
      <span className="text-[13px] text-muted">Pausa</span>
      <output aria-live="off" className="tabular text-[18px] font-medium text-ink">
        {formatClock(Math.max(0, end - Date.now()))}
      </output>
      <IconButton label="Encerrar a pausa" size={44} onClick={onStop}>
        <X size={16} aria-hidden="true" />
      </IconButton>
    </div>
  );
}

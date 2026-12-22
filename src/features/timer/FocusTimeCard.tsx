/**
 * Focus Time — cronômetro circular do dashboard e da página da atividade.
 *
 * Regras que o roadmap exige e estão implementadas aqui:
 *  - nunca inicia sozinho ao abrir a página;
 *  - o tempo sobrevive a recarga e a abas em segundo plano (timestamps);
 *  - cada sessão é registrada uma única vez;
 *  - reiniciar descarta, não registra tempo inexistente;
 *  - tempo parcial só entra no histórico por confirmação explícita;
 *  - trocar a duração zera o relógio, então fica travado enquanto houver tempo
 *    corrido e não registrado.
 *
 * Tocar no tempo abre a régua: o anel encolhe até o canto e vira miniatura, em
 * vez de sumir, para a troca ser lida como o mesmo cartão mudando de forma.
 */

import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Timer, X } from 'lucide-react';
import { Button, Card, CardHeader, IconButton, Menu, useToast } from '@/components/ui';
import { useStore } from '@/app/store';
import { useTimer } from '@/features/timer/useTimer';
import DurationRuler from '@/features/timer/DurationRuler';
import { endTimeLabel, RULER_MAX, snapMinutes } from '@/features/timer/durationScale';
import { formatClock } from '@/domain/dates';
import { findLesson } from '@/domain/metrics';

const RADIUS = 76;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function FocusTimeCard() {
  const timer = useStore((s) => s.timer);
  const start = useStore((s) => s.startTimer);
  const pause = useStore((s) => s.pauseTimer);
  const reset = useStore((s) => s.resetTimer);
  const commit = useStore((s) => s.commitElapsed);
  const setDuration = useStore((s) => s.setTimerDuration);
  const state = useStore((s) => s);
  const view = useTimer();
  const toast = useToast();

  const lesson = timer.lessonId ? findLesson(state, timer.lessonId) : null;
  const alreadyRecorded = timer.recordedRunId !== null && timer.recordedRunId === timer.runId;

  const [choosing, setChoosing] = useState(false);
  const [draft, setDraft] = useState(25);
  const trigger = useRef<HTMLButtonElement>(null);
  const ruler = useRef<HTMLDivElement>(null);
  const locked = view.running || (view.elapsedMs > 0 && !alreadyRecorded);

  const openRuler = () => {
    setDraft(snapMinutes(timer.durationMinutes));
    setChoosing(true);
  };
  const closeRuler = () => setChoosing(false);
  const confirm = (andStart: boolean) => {
    setDuration(draft);
    if (andStart) start();
    closeRuler();
  };

  // O foco acompanha a troca. Só depois do commit: antes, o destino ainda está
  // invisível e não aceita foco.
  const stage = useRef<HTMLDivElement>(null);
  const wasChoosing = useRef(false);
  useEffect(() => {
    if (choosing) {
      ruler.current?.focus({ preventScroll: true });
    } else if (wasChoosing.current && stage.current?.contains(document.activeElement)) {
      const next = trigger.current?.disabled
        ? stage.current.querySelector<HTMLElement>('.focus-controls button:not(:disabled)')
        : trigger.current;
      next?.focus({ preventScroll: true });
    }
    wasChoosing.current = choosing;
  }, [choosing]);

  // Uma sessão iniciada por outro caminho (dia difícil) manda a régua embora.
  useEffect(() => {
    if (locked) setChoosing(false);
  }, [locked]);

  // Com a régua aberta, o anel mostra a duração escolhida.
  const fraction = choosing ? draft / RULER_MAX : view.fraction;
  const offset = CIRCUMFERENCE * (1 - Math.min(1, fraction));
  const elapsedMinutes = Math.floor(view.elapsedMs / 60_000);

  return (
    <Card className="flex flex-col p-6" aria-labelledby="focus-time-title">
      <CardHeader
        titleId="focus-time-title"
        icon={<Timer size={19} strokeWidth={2} aria-hidden="true" />}
        title="Focus Time"
        action={
          <Menu
            label="Opções do Focus Time"
            items={[15, 25, 45, 60].map((minutes) => ({
              label: `${minutes} minutos`,
              disabled: locked,
              onSelect: () => {
                setDuration(minutes);
                setChoosing(false);
              },
            }))}
          />
        }
      />

      <div className="mt-5 flex flex-1 flex-col justify-center">
        <div
          ref={stage}
          className="focus-stage relative h-[310px] w-full"
          data-choosing={choosing}
          onKeyDown={(e) => {
            if (choosing && e.key === 'Escape') closeRuler();
          }}
        >
          <div className="focus-ring absolute left-0 top-0" style={{ width: 186, height: 186 }}>
          <svg width={186} height={186} viewBox="0 0 186 186" aria-hidden="true">
            <circle
              cx={93}
              cy={93}
              r={RADIUS}
              fill="none"
              stroke="var(--color-sage-soft)"
              strokeWidth={9}
              strokeLinecap="round"
              strokeDasharray="2 10"
              opacity={0.9}
            />
            <circle
              cx={93}
              cy={93}
              r={RADIUS}
              fill="none"
              stroke="var(--color-sage)"
              strokeWidth={9}
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={offset}
              transform="rotate(-90 93 93)"
              className="focus-arc"
            />
          </svg>
          <div className="focus-clock absolute inset-0 flex flex-col items-center justify-center">
            <output
              aria-live="off"
              className="tabular text-[34px] leading-none font-medium text-ink"
            >
              {formatClock(view.remainingMs)}
            </output>
            <p className="mt-2 max-w-[120px] truncate text-center text-[13px] text-muted">
              {lesson ? lesson.title : 'Study session'}
            </p>
          </div>
          <button
            ref={trigger}
            type="button"
            aria-label={`Mudar a duração, hoje em ${timer.durationMinutes} minutos`}
            aria-expanded={choosing}
            disabled={locked}
            onClick={openRuler}
            className="focus-trigger absolute inset-[14px] rounded-full"
          />
        </div>

        <div className="focus-controls absolute inset-x-0 top-[210px]">
        <div className="flex items-center justify-center gap-4">
          <IconButton
            label="Pausar"
            size={44}
            onClick={pause}
            disabled={!view.running}
          >
            <Pause size={17} strokeWidth={2} aria-hidden="true" />
          </IconButton>
          <IconButton
            label={view.finished ? 'Sessão concluída' : 'Iniciar'}
            tone="dark"
            size={54}
            onClick={start}
            disabled={view.running || view.finished}
          >
            <Play size={20} strokeWidth={2} fill="currentColor" aria-hidden="true" />
          </IconButton>
          <IconButton label="Reiniciar" size={44} onClick={reset}>
            <RotateCcw size={17} strokeWidth={2} aria-hidden="true" />
          </IconButton>
        </div>

        <div className="mt-4 min-h-[22px] text-center">
          {view.finished && alreadyRecorded ? (
            <p className="text-[12px] text-green-dark">
              Sessão de {timer.durationMinutes} min registrada.
            </p>
          ) : !view.running && elapsedMinutes >= 1 && !alreadyRecorded ? (
            <button
              type="button"
              onClick={() => {
                commit();
                toast(`${elapsedMinutes} min registrados.`);
              }}
              className="text-[12px] font-medium text-pink underline underline-offset-2"
            >
              Registrar {elapsedMinutes} min estudados
            </button>
          ) : (
            <p className="text-[12px] text-faint">
              {view.running
                ? 'Em andamento'
                : locked
                  ? 'Reinicie para mudar o tempo'
                  : 'Toque no tempo para ajustar'}
            </p>
          )}
        </div>
        </div>

        <div
          role="group"
          aria-label="Escolher a duração"
          className="focus-chooser absolute inset-0 flex flex-col"
        >
          <div className="flex h-11 items-center justify-between gap-2 pl-14">
            <p className="text-[13px] leading-tight font-medium text-ink">Quanto tempo?</p>
            <IconButton label="Cancelar" onClick={closeRuler}>
              <X size={15} strokeWidth={2} aria-hidden="true" />
            </IconButton>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center">
            <p
              aria-hidden="true"
              className="tabular flex items-baseline text-[46px] leading-none font-medium text-ink"
            >
              {/* A chave por casa faz só o algarismo que mudou rolar. */}
              {[...String(draft)].reverse().map((digit, place) => (
                <span key={`${place}-${digit}`} className="digit-roll" style={{ order: -place }}>
                  {digit}
                </span>
              ))}
              <span className="ml-1.5 text-[17px] text-muted" style={{ order: 1 }}>
                min
              </span>
            </p>
            <EndTime minutes={draft} />
          </div>
          <DurationRuler
            ref={ruler}
            value={draft}
            valueText={`${draft} minutos`}
            onChange={setDraft}
          />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button size="sm" className="h-11" onClick={() => confirm(false)}>
              Definir
            </Button>
            <Button size="sm" variant="primary" className="h-11" onClick={() => confirm(true)}>
              <Play size={13} fill="currentColor" aria-hidden="true" /> Iniciar
            </Button>
          </div>
        </div>
        </div>
      </div>
    </Card>
  );
}

/** "Termina às 15:40". Se a régua ficar aberta, o horário acompanha o relógio. */
function EndTime({ minutes }: { minutes: number }) {
  const timezone = useStore((s) => s.settings.timezone);
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 15_000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <p className="tabular mt-2 text-[13px] text-muted">
      Termina às {endTimeLabel(new Date(), minutes, timezone)}
    </p>
  );
}

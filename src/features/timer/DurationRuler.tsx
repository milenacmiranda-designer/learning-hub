/**
 * Régua de duração: o marcador fica parado no centro e a régua corre por baixo.
 *
 * Enquanto o dedo está na tela a posição é a do dedo, sem curva. Ao soltar, uma
 * mola leva até o traço mais próximo a partir da velocidade do gesto, e pode
 * ser agarrada no meio. A posição é escrita direto no elemento: o React só
 * entra quando o minuto muda.
 */

import { forwardRef, useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { cx } from '@/components/ui';
import {
  minutesToPx,
  pxToMinutes,
  releaseMinutes,
  RULER_MAX,
  RULER_MIN,
  RULER_PRESETS,
  RULER_STEP,
  RULER_TICKS,
  rubberBand,
  snapMinutes,
  TICK_PX,
} from './durationScale';

const STIFFNESS = 320;
const DAMPING = 32;
/** Abaixo disso foi um toque, não um arrasto. */
const TAP_PX = 5;
/** Parada antes de soltar: o embalo já passou. */
const STALE_MS = 80;
/** Teto do embalo, em px/s: puxão brusco não pode jogar a régua longe. */
const MAX_VELOCITY = 1800;

const DurationRuler = forwardRef<
  HTMLDivElement,
  { value: number; valueText: string; onChange: (minutes: number) => void }
>(function DurationRuler({ value, valueText, onChange }, ref) {
  const track = useRef<HTMLDivElement>(null);
  const position = useRef(minutesToPx(value));
  const target = useRef(value);
  const frame = useRef(0);
  const drag = useRef<{
    id: number;
    startX: number;
    startPx: number;
    lastX: number;
    lastT: number;
    velocity: number;
    moved: boolean;
  } | null>(null);

  const place = (px: number) => {
    position.current = px;
    if (track.current) track.current.style.transform = `translateX(${-px}px)`;
  };

  const settle = (minutes: number, velocity = 0) => {
    cancelAnimationFrame(frame.current);
    target.current = minutes;
    const goal = minutesToPx(minutes);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      place(goal);
      return;
    }
    let v = velocity;
    let last = performance.now();
    const step = (now: number) => {
      // Passos de 4ms somando o tempo real: em aparelho lento a régua mostra
      // menos quadros, mas chega ao traço na mesma hora.
      let rest = Math.min(1, Math.max(0, (now - last) / 1000));
      last = now;
      let next = position.current;
      while (rest > 0) {
        const dt = Math.min(0.004, rest);
        v += (-STIFFNESS * (next - goal) - DAMPING * v) * dt;
        next += v * dt;
        rest -= dt;
      }
      if (Math.abs(next - goal) < 0.3 && Math.abs(v) < 8) {
        place(goal);
        return;
      }
      place(next);
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };

  const choose = (minutes: number, velocity = 0) => {
    if (minutes !== target.current) onChange(minutes);
    settle(minutes, velocity);
  };

  useEffect(() => {
    place(minutesToPx(target.current));
    return () => cancelAnimationFrame(frame.current);
  }, []);

  // Valor trocado por fora da régua.
  useEffect(() => {
    if (value !== target.current && !drag.current) settle(value);
  }, [value]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current || (e.pointerType === 'mouse' && e.button !== 0)) return;
    cancelAnimationFrame(frame.current);
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      id: e.pointerId,
      startX: e.clientX,
      startPx: position.current,
      lastX: e.clientX,
      lastT: e.timeStamp,
      velocity: 0,
      moved: false,
    };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (Math.abs(e.clientX - d.startX) > TAP_PX) d.moved = true;
    const dt = (e.timeStamp - d.lastT) / 1000;
    if (dt > 0) {
      const instant = -(e.clientX - d.lastX) / dt;
      d.velocity = d.velocity * 0.4 + instant * 0.6;
      d.lastX = e.clientX;
      d.lastT = e.timeStamp;
    }
    place(rubberBand(d.startPx - (e.clientX - d.startX)));
    const minutes = pxToMinutes(position.current);
    if (minutes !== target.current) {
      target.current = minutes;
      onChange(minutes);
    }
  };

  const finish = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved && e.type === 'pointerup') {
      const box = e.currentTarget.getBoundingClientRect();
      choose(pxToMinutes(position.current + e.clientX - (box.left + box.width / 2)));
      return;
    }
    const fresh = e.type === 'pointerup' && e.timeStamp - d.lastT < STALE_MS;
    const velocity = fresh ? Math.max(-MAX_VELOCITY, Math.min(MAX_VELOCITY, d.velocity)) : 0;
    choose(releaseMinutes(position.current, velocity), velocity);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const now = target.current;
    const next: Record<string, number> = {
      ArrowRight: now + RULER_STEP,
      ArrowUp: now + RULER_STEP,
      ArrowLeft: now - RULER_STEP,
      ArrowDown: now - RULER_STEP,
      PageUp: now + 15,
      PageDown: now - 15,
      Home: RULER_MIN,
      End: RULER_MAX,
    };
    const minutes = next[e.key];
    if (minutes === undefined) return;
    e.preventDefault();
    choose(snapMinutes(minutes));
  };

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label="Duração da sessão"
      aria-valuemin={RULER_MIN}
      aria-valuemax={RULER_MAX}
      aria-valuenow={value}
      aria-valuetext={valueText}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={finish}
      onKeyDown={onKeyDown}
      className="duration-ruler relative h-16 w-full cursor-grab select-none overflow-hidden active:cursor-grabbing"
    >
      <div className="ruler-fade absolute inset-0" aria-hidden="true">
        <div ref={track} className="absolute inset-y-0 left-1/2 w-0">
          {RULER_TICKS.map((m, i) => {
            const preset = RULER_PRESETS.includes(m);
            const labelled = preset || m === RULER_MIN || m === 90 || m === RULER_MAX;
            return (
              <div
                key={m}
                className="absolute bottom-2 flex w-8 -translate-x-1/2 flex-col items-center gap-1.5"
                style={{ left: i * TICK_PX }}
              >
                {labelled ? (
                  <span
                    className={cx(
                      'tabular text-[12px] leading-none',
                      preset ? 'font-medium text-ink' : 'text-muted',
                    )}
                  >
                    {m}
                  </span>
                ) : null}
                <span
                  className={cx(
                    'w-[2px] rounded-full',
                    preset ? 'h-4 bg-pink' : labelled ? 'h-4 bg-sage' : 'h-2.5 bg-sage',
                  )}
                />
              </div>
            );
          })}
        </div>
      </div>
      {/* Marcador fixo */}
      <span
        aria-hidden="true"
        className="absolute bottom-1 left-1/2 h-6 w-[3px] -translate-x-1/2 rounded-full bg-green-deep"
      />
    </div>
  );
});

export default DurationRuler;

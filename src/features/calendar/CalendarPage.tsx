/**
 * Calendário: semana ou mês, dia selecionado, planejado x realizado.
 *
 * Atividades atrasadas continuam visíveis e pendentes — nunca são concluídas
 * automaticamente nem somem do calendário.
 */

import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarPlus, ChevronLeft, ChevronRight, Clock, Trash2 } from 'lucide-react';
import { useStore } from '@/app/store';
import {
  addDays,
  dateKey,
  diffDays,
  formatLongDate,
  formatMinutes,
  formatMonthYear,
  startOfWeek,
  todayKey,
  WEEKDAY_LABELS,
} from '@/domain/dates';
import { buildPlan, findLesson, nextPendingLesson, activeRoadmaps } from '@/domain/metrics';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Divider,
  EmptyState,
  cx,
  useToast,
} from '@/components/ui';
import { Strike } from '@/components/ui/motion';
import type { UserState } from '@/domain/types';
import ManualSessionForm from './ManualSessionForm';

type View = 'week' | 'month';

export default function CalendarPage() {
  const state = useStore((s) => s) as unknown as UserState;
  const applyPlan = useStore((s) => s.applyPlan);
  const unschedule = useStore((s) => s.unschedule);
  const reschedule = useStore((s) => s.rescheduleEntry);
  const toggleLesson = useStore((s) => s.toggleLesson);
  const navigate = useNavigate();
  const toast = useToast();

  const tz = state.settings.timezone;
  const today = todayKey(tz);
  const [view, setView] = useState<View>('week');
  const [anchor, setAnchor] = useState(today);
  const [selected, setSelected] = useState(today);

  const days = useMemo(() => {
    if (view === 'week') {
      const start = startOfWeek(anchor);
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    const [y, m] = anchor.split('-').map(Number);
    const first = `${y}-${String(m).padStart(2, '0')}-01`;
    const daysInMonth = new Date(y!, m!, 0).getDate();
    const lead = (new Date(`${first}T12:00:00`).getDay() + 6) % 7; // segunda = 0
    return [
      ...Array.from({ length: lead }, (_, i) => addDays(first, i - lead)),
      ...Array.from({ length: daysInMonth }, (_, i) => addDays(first, i)),
    ];
  }, [view, anchor]);

  const sessionsByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of state.sessions) {
      const key = dateKey(new Date(s.endedAt), tz);
      map.set(key, (map.get(key) ?? 0) + s.minutes);
    }
    return map;
  }, [state.sessions, tz]);

  const entriesByDay = useMemo(() => {
    const map = new Map<string, typeof state.schedule>();
    for (const e of state.schedule) {
      map.set(e.date, [...(map.get(e.date) ?? []), e]);
    }
    return map;
  }, [state.schedule]);

  const overdue = state.schedule.filter(
    (e) => e.date < today && state.progress[e.lessonId]?.status !== 'completed',
  );

  const selectedEntries = entriesByDay.get(selected) ?? [];
  const selectedMinutes = sessionsByDay.get(selected) ?? 0;
  const roadmaps = activeRoadmaps(state);

  function shift(delta: number) {
    setAnchor(view === 'week' ? addDays(anchor, delta * 7) : addDays(anchor, delta * 30));
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] font-medium tracking-[-0.02em] text-ink">Calendário</h1>
          <p className="mt-2 text-[14px] text-muted">
            Planejado e realizado lado a lado. Atrasos continuam pendentes até você resolvê-los.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => {
            const entries = buildPlan(state, { from: today, days: 28 });
            if (!entries.length) {
              toast('Tudo já planejado ou concluído.');
              return;
            }
            applyPlan(entries);
            toast(`${entries.length} atividades distribuídas.`);
          }}
        >
          <CalendarPlus size={16} aria-hidden="true" /> Planejar 4 semanas
        </Button>
      </div>

      {overdue.length ? (
        <Card className="mb-5 border-[#F2DCB8] bg-[#FDF6EA] p-4">
          <p className="text-[13px] text-[#7A4F0F]">
            <strong className="font-medium">
              {overdue.length} atividade{overdue.length > 1 ? 's' : ''} atrasada
              {overdue.length > 1 ? 's' : ''}.
            </strong>{' '}
            Elas seguem pendentes. Remarque para uma data futura ou conclua.
          </p>
          <ul className="mt-3 flex flex-col gap-2">
            {overdue.slice(0, 5).map((e) => {
              const lesson = findLesson(state, e.lessonId);
              if (!lesson) return null;
              return (
                <li key={e.id} className="flex flex-wrap items-center gap-2 text-[13px]">
                  <span className="text-ink">{lesson.title}</span>
                  <span className="text-muted">· {Math.abs(diffDays(e.date, today))} dia(s) atrás</span>
                  <Button size="sm" variant="secondary" onClick={() => reschedule(e.id, today)}>
                    Trazer para hoje
                  </Button>
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-6">
        <Card className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Período anterior"
                onClick={() => shift(-1)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-white text-ink hover:border-ink/25"
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <span className="min-w-[160px] text-center text-[15px] font-medium text-ink">
                {formatMonthYear(anchor)}
              </span>
              <button
                type="button"
                aria-label="Próximo período"
                onClick={() => shift(1)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-white text-ink hover:border-ink/25"
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div role="tablist" aria-label="Modo de visualização" className="flex rounded-full border border-border bg-white p-1">
                {(['week', 'month'] as View[]).map((v) => (
                  <button
                    key={v}
                    role="tab"
                    aria-selected={view === v}
                    onClick={() => setView(v)}
                    className={cx(
                      'rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors',
                      view === v ? 'bg-green-deep text-white' : 'text-muted hover:text-ink',
                    )}
                  >
                    {v === 'week' ? 'Semana' : 'Mês'}
                  </button>
                ))}
              </div>
              <Button size="sm" variant="ghost" onClick={() => { setAnchor(today); setSelected(today); }}>
                Hoje
              </Button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-7 gap-1.5 text-center text-[11px] text-muted">
            {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>

          <div className="mt-2 grid grid-cols-7 gap-1.5">
            {days.map((day) => {
              const planned = entriesByDay.get(day) ?? [];
              const pending = planned.filter(
                (e) => state.progress[e.lessonId]?.status !== 'completed',
              ).length;
              const minutes = sessionsByDay.get(day) ?? 0;
              const isToday = day === today;
              const isSelected = day === selected;
              const inPeriod = view === 'week' || day.slice(0, 7) === anchor.slice(0, 7);

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelected(day)}
                  aria-current={isToday ? 'date' : undefined}
                  aria-label={`${formatLongDate(day)}, ${planned.length} planejadas, ${minutes} minutos estudados`}
                  className={cx(
                    'flex min-h-[78px] flex-col items-start gap-1 rounded-[12px] border p-2 text-left transition-colors',
                    isSelected
                      ? 'border-green-dark bg-sage-softer'
                      : 'border-border-soft bg-white/60 hover:border-ink/15',
                    !inPeriod && 'opacity-40',
                  )}
                >
                  <span
                    className={cx(
                      'tabular text-[13px]',
                      isToday ? 'font-semibold text-pink' : 'text-ink',
                    )}
                  >
                    {Number(day.slice(8))}
                  </span>
                  {planned.length ? (
                    <span className="text-[10px] leading-tight text-muted">
                      {planned.length} plan.
                      {pending === 0 ? ' ✓' : ''}
                    </span>
                  ) : null}
                  {minutes > 0 ? (
                    <span className="mt-auto inline-flex items-center gap-1 rounded-full bg-sage-soft px-1.5 py-0.5 text-[10px] text-green-dark">
                      <Clock size={9} aria-hidden="true" /> {minutes}m
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </Card>

        {/* Dia selecionado */}
        <Card className="p-6">
          <h2 className="text-[17px] font-medium text-ink">{formatLongDate(selected)}</h2>
          <p className="mt-1 text-[13px] text-muted">
            {selectedEntries.length} planejada{selectedEntries.length === 1 ? '' : 's'} ·{' '}
            {formatMinutes(selectedMinutes)} estudados
          </p>

          <Divider className="my-4" />

          {selectedEntries.length ? (
            <ul className="flex flex-col gap-2">
              {selectedEntries.map((entry) => {
                const lesson = findLesson(state, entry.lessonId);
                if (!lesson) return null;
                const done = state.progress[entry.lessonId]?.status === 'completed';
                return (
                  <li
                    key={entry.id}
                    className="flex items-start gap-3 rounded-[12px] border border-border-soft bg-white/60 p-3"
                  >
                    <Checkbox
                      checked={done}
                      label={`Marcar ${lesson.title}`}
                      onChange={() => toggleLesson(lesson.id)}
                    />
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => navigate(`/study/${lesson.id}`)}
                        className={cx(
                          'block w-full truncate text-left text-[14px] font-medium',
                          done ? 'text-muted' : 'text-ink',
                        )}
                      >
                        <Strike done={done}>{lesson.title}</Strike>
                      </button>
                      <p className="text-[12px] text-muted">{entry.plannedMinutes} min planejados</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <input
                          type="date"
                          aria-label={`Remarcar ${lesson.title}`}
                          className="h-8 rounded-full border border-border bg-white px-3 text-[12px] text-ink focus:border-pink focus:outline-none"
                          value={entry.date}
                          onChange={(e) => reschedule(entry.id, e.target.value)}
                        />
                        <button
                          type="button"
                          aria-label={`Remover ${lesson.title} do planejamento`}
                          onClick={() => {
                            unschedule(entry.id);
                            toast('Removida do planejamento.');
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-black/[0.04] hover:text-ink"
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState
              compact
              title="Nada planejado neste dia"
              description="Use o botão de planejar ou adicione a próxima atividade pendente."
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const roadmap = roadmaps[0];
                    const lesson = roadmap ? nextPendingLesson(state, roadmap.id) : undefined;
                    if (!lesson) {
                      toast('Nenhuma atividade pendente.');
                      return;
                    }
                    useStore.getState().scheduleLesson(lesson.id, selected);
                    toast(`"${lesson.title}" adicionada.`);
                  }}
                >
                  Adicionar próxima pendente
                </Button>
              }
            />
          )}

          <Divider className="my-5" />

          <h3 className="text-[14px] font-medium text-ink">Registrar sessão manual</h3>
          <p className="mt-1 text-[12px] text-muted">
            Para estudo feito fora do cronômetro. Entra nas horas reais.
          </p>
          <div className="mt-3">
            <ManualSessionForm date={selected} />
          </div>

          <Divider className="my-5" />

          <p className="text-[12px] text-muted">
            Dias disponíveis para planejamento:{' '}
            {state.settings.availableWeekdays.map((d) => WEEKDAY_LABELS[d]).join(', ') || 'nenhum'} ·{' '}
            {state.settings.dailyMinutes} min/dia.
          </p>
          <Badge tone="neutral" className="mt-2">
            Ajuste em Configurações
          </Badge>
        </Card>
      </div>
    </>
  );
}

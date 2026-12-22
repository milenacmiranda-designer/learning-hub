/**
 * Todas as métricas do app saem daqui, sempre recalculadas a partir dos
 * registros brutos da usuária. Nada de percentual ou hora persistida.
 *
 * Regras herdadas do roadmap:
 *  - horas = soma de sessões realmente cumpridas (timer concluído ou registro
 *    manual confirmado), nunca tempo planejado;
 *  - aulas = IDs distintos concluídos;
 *  - dias = datas locais distintas com estudo confirmado;
 *  - delta só aparece quando existe histórico suficiente para compará-lo.
 */

import type { Kpis, Lesson, RoadmapProgress, StudyPeriod, UserState } from './types';
import { lessonsById, modulesByRoadmap, orderedLessons, roadmapsById, weeksByRoadmap } from './seed';
import { addDays, dateKey, diffDays, todayKey, weekdayOf } from './dates';

/** Seed + trilhas criadas pela usuária. */
export function allLessons(state: UserState): Lesson[] {
  return [...lessonsById.values(), ...state.customLessons];
}

export function lessonsOf(state: UserState, roadmapId: string): Lesson[] {
  const custom = state.customLessons.filter((l) => l.roadmapId === roadmapId);
  if (custom.length) {
    return [...orderedLessons(roadmapId), ...custom].sort(
      (a, b) => a.weekNumber - b.weekNumber || a.order - b.order,
    );
  }
  return orderedLessons(roadmapId);
}

export function findLesson(state: UserState, lessonId: string): Lesson | undefined {
  return lessonsById.get(lessonId) ?? state.customLessons.find((l) => l.id === lessonId);
}

export function isCompleted(state: UserState, lessonId: string): boolean {
  return state.progress[lessonId]?.status === 'completed';
}

/* ==========================================================================
   KPIs do topo
   ========================================================================== */

export function computeKpis(state: UserState): Kpis {
  const minutes = state.sessions.reduce((sum, s) => sum + s.minutes, 0);
  const lessons = Object.values(state.progress).filter((p) => p.status === 'completed').length;

  const tz = state.settings.timezone;
  const days = new Set<string>();
  for (const s of state.sessions) days.add(dateKey(new Date(s.endedAt), tz));
  for (const p of Object.values(state.progress)) days.add(dateKey(new Date(p.completedAt), tz));

  return { minutesStudied: minutes, lessonsCompleted: lessons, studyDays: days.size };
}

/**
 * Os mesmos números do painel, mas restritos a um intervalo de datas.
 *
 * `computeKpis` responde "desde sempre", que é o certo para o dashboard e
 * inútil num relatório: ninguém imprime um acumulado de meses para falar da
 * última quinzena.
 */
export function kpisInRange(state: UserState, from: string, to: string): Kpis {
  const tz = state.settings.timezone;
  const dentro = (iso: string) => {
    const key = dateKey(new Date(iso), tz);
    return key >= from && key <= to;
  };

  const minutes = state.sessions
    .filter((s) => dentro(s.endedAt))
    .reduce((sum, s) => sum + s.minutes, 0);

  const concluidas = Object.values(state.progress).filter(
    (p) => p.status === 'completed' && dentro(p.completedAt),
  );

  const days = new Set<string>();
  for (const s of state.sessions) if (dentro(s.endedAt)) days.add(dateKey(new Date(s.endedAt), tz));
  for (const p of concluidas) days.add(dateKey(new Date(p.completedAt), tz));

  return { minutesStudied: minutes, lessonsCompleted: concluidas.length, studyDays: days.size };
}

/** Dias consecutivos de estudo terminando hoje (ou ontem, se hoje ainda não teve). */
export function computeStreak(state: UserState): number {
  const tz = state.settings.timezone;
  const days = new Set<string>();
  for (const s of state.sessions) days.add(dateKey(new Date(s.endedAt), tz));
  for (const p of Object.values(state.progress)) days.add(dateKey(new Date(p.completedAt), tz));
  if (!days.size) return 0;

  const today = todayKey(tz);
  let cursor = days.has(today) ? today : addDays(today, -1);
  if (!days.has(cursor)) return 0;

  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/* ==========================================================================
   Progresso por trilha
   ========================================================================== */

function countCompletedUnits(state: UserState, roadmapId: string): { done: number; total: number; label: string } {
  // Inglês conta semanas (16); Figma conta módulos (8). É o denominador que o
  // próprio roadmap usa, então o rótulo acompanha.
  if (roadmapId === 'english') {
    const weeks = weeksByRoadmap[roadmapId] ?? [];
    const done = weeks.filter(
      (w) => w.sessionIds.length > 0 && w.sessionIds.every((id) => isCompleted(state, id)),
    ).length;
    return { done, total: weeks.length, label: 'semanas' };
  }
  const modules = modulesByRoadmap[roadmapId] ?? [];
  if (modules.length) {
    const lessons = lessonsOf(state, roadmapId);
    const done = modules.filter((m) => {
      const own = lessons.filter((l) => l.moduleId === m.id);
      return own.length > 0 && own.every((l) => isCompleted(state, l.id));
    }).length;
    return { done, total: modules.length, label: 'módulos' };
  }
  // Trilha criada pela usuária: não tem módulos nem semanas no seed, então a
  // unidade é a própria atividade.
  const lessons = lessonsOf(state, roadmapId);
  return {
    done: lessons.filter((l) => isCompleted(state, l.id)).length,
    total: lessons.length,
    label: 'atividades',
  };
}

export function roadmapProgress(state: UserState, roadmapId: string): RoadmapProgress {
  const lessons = lessonsOf(state, roadmapId);
  const total = lessons.length;
  const completed = lessons.filter((l) => isCompleted(state, l.id));
  const percent = total ? Math.round((completed.length / total) * 100) : 0;

  const minutes = state.sessions
    .filter((s) => s.roadmapId === roadmapId)
    .reduce((sum, s) => sum + s.minutes, 0);

  const units = countCompletedUnits(state, roadmapId);

  // Delta de 7 dias: só faz sentido se houver conclusão anterior a essa janela.
  const cutoff = Date.now() - 7 * 86_400_000;
  const olderThanWindow = completed.filter((l) => {
    const at = state.progress[l.id]?.completedAt;
    return at ? new Date(at).getTime() <= cutoff : false;
  });
  const hasHistory = olderThanWindow.length > 0;
  const previousPercent = total ? Math.round((olderThanWindow.length / total) * 100) : 0;
  const delta = hasHistory ? percent - previousPercent : null;

  return {
    roadmapId,
    completedLessons: completed.length,
    totalLessons: total,
    percent,
    unitsCompleted: units.done,
    totalUnits: units.total,
    unitLabel: units.label,
    minutesStudied: minutes,
    delta,
  };
}

export function activeRoadmaps(state: UserState) {
  const seedRoadmaps = [...roadmapsById.values()];
  return [...seedRoadmaps, ...state.customRoadmaps].filter((r) => !r.archived);
}

export function allRoadmaps(state: UserState) {
  return [...roadmapsById.values(), ...state.customRoadmaps];
}

/* ==========================================================================
   Próxima atividade
   ========================================================================== */

/** Primeira aula pendente na ordem canônica da trilha. */
export function nextPendingLesson(state: UserState, roadmapId: string): Lesson | undefined {
  return lessonsOf(state, roadmapId).find((l) => !isCompleted(state, l.id));
}

/**
 * Próxima atividade a estudar agora: primeiro o que está planejado para hoje e
 * ainda pendente; se não houver plano, a próxima pendente da trilha mais atrasada.
 */
export function nextUpLesson(state: UserState): Lesson | undefined {
  const today = todayKey(state.settings.timezone);
  const planned = state.schedule
    .filter((e) => e.date === today)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .find((e) => !isCompleted(state, e.lessonId));
  if (planned) return findLesson(state, planned.lessonId);

  const candidates = activeRoadmaps(state)
    .map((r) => ({ roadmap: r, progress: roadmapProgress(state, r.id) }))
    .filter((c) => c.progress.completedLessons < c.progress.totalLessons)
    .sort((a, b) => a.progress.percent - b.progress.percent);

  for (const c of candidates) {
    const lesson = nextPendingLesson(state, c.roadmap.id);
    if (lesson) return lesson;
  }
  return undefined;
}

/* ==========================================================================
   Plano do dia
   ========================================================================== */

export interface PlanItem {
  entry: { id: string; date: string; lessonId: string; roadmapId: string; plannedMinutes: number };
  lesson: Lesson;
  completed: boolean;
}

export interface DayPlan {
  date: string;
  items: PlanItem[];
  totalMinutes: number;
  completedCount: number;
  /** Fatias da barra de distribuição, já arredondadas para somar 100. */
  distribution: { roadmapId: string; label: string; minutes: number; percent: number }[];
}

/** Nome curto para a barra de distribuição, que tem pouco espaço horizontal. */
export function shortRoadmapLabel(state: UserState, roadmapId: string): string {
  if (roadmapId === 'figma') return 'Figma';
  if (roadmapId === 'english') return 'Inglês';
  const custom = state.customRoadmaps.find((r) => r.id === roadmapId);
  const title = custom?.title ?? roadmapsById.get(roadmapId)?.title ?? 'Outros';
  return title.split(' ')[0] ?? title;
}

export function dayPlan(state: UserState, date: string): DayPlan {
  const entries = state.schedule
    .filter((e) => e.date === date)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const items: PlanItem[] = [];
  for (const entry of entries) {
    const lesson = findLesson(state, entry.lessonId);
    if (!lesson) continue; // entrada órfã: ignora sem quebrar a tela
    items.push({ entry, lesson, completed: isCompleted(state, entry.lessonId) });
  }

  const totalMinutes = items.reduce((sum, i) => sum + i.entry.plannedMinutes, 0);

  const byRoadmap = new Map<string, number>();
  for (const i of items) {
    byRoadmap.set(i.entry.roadmapId, (byRoadmap.get(i.entry.roadmapId) ?? 0) + i.entry.plannedMinutes);
  }

  const raw = [...byRoadmap.entries()].map(([roadmapId, minutes]) => ({
    roadmapId,
    label: shortRoadmapLabel(state, roadmapId),
    minutes,
    percent: totalMinutes ? (minutes / totalMinutes) * 100 : 0,
  }));

  // Arredondamento de maior resto, para a soma fechar exatamente em 100.
  const distribution = largestRemainder(raw);

  return {
    date,
    items,
    totalMinutes,
    completedCount: items.filter((i) => i.completed).length,
    distribution,
  };
}

function largestRemainder<T extends { percent: number }>(rows: T[]): T[] {
  if (!rows.length) return rows;
  const floors = rows.map((r) => Math.floor(r.percent));
  let remaining = 100 - floors.reduce((a, b) => a + b, 0);
  const order = rows
    .map((r, i) => ({ i, frac: r.percent - Math.floor(r.percent) }))
    .sort((a, b) => b.frac - a.frac);
  const result = floors.slice();
  let k = 0;
  while (remaining > 0 && order.length) {
    result[order[k % order.length]!.i] += 1;
    remaining -= 1;
    k += 1;
  }
  return rows.map((r, i) => ({ ...r, percent: result[i]! }));
}

/* ==========================================================================
   Gerador de planejamento
   ========================================================================== */

/**
 * Distribui as próximas aulas pendentes nos dias disponíveis, respeitando o
 * limite diário de minutos. Não apaga nada que já estava planejado nem marca
 * atividade como concluída.
 */
/**
 * Minutos que a trilha ainda consome: soma das aulas não concluídas.
 */
export function remainingMinutesOf(state: UserState, roadmapId: string): number {
  return lessonsOf(state, roadmapId)
    .filter((l) => !isCompleted(state, l.id))
    .reduce((acc, l) => acc + l.estimatedMinutes, 0);
}

/** Os dias da semana valendo para um período: os dele, ou os globais. */
export function weekdaysOf(state: UserState, period: StudyPeriod): number[] {
  return period.weekdays.length ? period.weekdays : state.settings.availableWeekdays;
}

function allows(weekdays: number[], date: string): boolean {
  return weekdays.length === 0 || weekdays.includes(weekdayOf(date));
}

/**
 * Períodos de uma trilha, do mais recente para o mais antigo início.
 * Dois períodos da mesma trilha podem coexistir — é assim que se marca uma
 * pausa no meio sem apagar o compromisso.
 */
export function periodsOf(state: UserState, roadmapId: string): StudyPeriod[] {
  return state.studyPeriods
    .filter((p) => p.roadmapId === roadmapId)
    .sort((a, b) => a.from.localeCompare(b.from));
}

/**
 * Quem manda na trilha nesta data.
 *
 * Uma trilha com período definido é governada **só** por ele — nunca volta ao
 * orçamento global, porque "inglês de 08/12 a 22/12" também diz quando a
 * trilha não acontece. Os três desfechos:
 *
 *  - `shared`: a trilha não tem período nenhum, então divide o tempo diário
 *    geral com as outras, que é o comportamento de sempre;
 *  - um período: ele dita o tempo daquele dia;
 *  - `rest`: antes do primeiro início, numa pausa entre dois períodos, ou
 *    depois do último dia final.
 *
 * Passado o dia final o plano **para**: o calendário recebe só o que a usuária
 * se comprometeu a fazer. Quem conta o resto é a projeção, que segue dizendo
 * em que dia a trilha terminaria naquele ritmo. Avisar não é agendar.
 */
function governingPeriod(
  state: UserState,
  roadmapId: string,
  date: string,
): StudyPeriod | 'shared' | 'rest' {
  const all = periodsOf(state, roadmapId);
  if (!all.length) return 'shared';
  if (date < all[0]!.from) return 'rest';

  const covering = all.find((p) => date >= p.from && date <= p.to);
  if (covering) return covering;

  return 'rest';
}

/** O último dia que algum período desta trilha cobre. */
function lastPeriodEnd(state: UserState, roadmapId: string): string | null {
  const all = periodsOf(state, roadmapId);
  return all.length ? all[all.length - 1]!.to : null;
}

/* ==========================================================================
   Gerador de planejamento
   ========================================================================== */

interface PlanEntry {
  date: string;
  lessonId: string;
  roadmapId: string;
  plannedMinutes: number;
}

interface Queue {
  roadmapId: string;
  lessons: Lesson[];
  cursor: number;
}

function pendingQueues(state: UserState): Queue[] {
  const alreadyPlanned = new Set(state.schedule.map((e) => e.lessonId));
  return activeRoadmaps(state).map((r) => ({
    roadmapId: r.id,
    lessons: lessonsOf(state, r.id).filter(
      (l) => !isCompleted(state, l.id) && !alreadyPlanned.has(l.id),
    ),
    cursor: 0,
  }));
}

/**
 * Enche um dia a partir de uma fila, dentro de um orçamento de minutos.
 *
 * Estourar o teto só é aceitável quando o dia está vazio: do contrário uma
 * aula mais longa que o tempo diário nunca seria agendada e a fila travaria.
 */
function fillFromQueue(queue: Queue, date: string, budget: number, out: PlanEntry[]): void {
  let left = budget;
  let placed = 0;
  while (queue.cursor < queue.lessons.length) {
    const lesson = queue.lessons[queue.cursor]!;
    if (lesson.estimatedMinutes > left && placed > 0) break;
    if (left <= 0) break;
    queue.cursor += 1;
    out.push({
      date,
      lessonId: lesson.id,
      roadmapId: queue.roadmapId,
      plannedMinutes: lesson.estimatedMinutes,
    });
    left -= lesson.estimatedMinutes;
    placed += 1;
  }
}

/**
 * Distribui as próximas aulas pendentes nos dias disponíveis.
 *
 * Duas regras convivem, e a ordem importa:
 *  1. trilha com período ativo no dia tem orçamento **próprio** (o
 *     `minutesPerDay` dela) e não disputa com ninguém;
 *  2. trilha sem período no dia cai no orçamento global compartilhado, que é
 *     o comportamento de quem nunca definiu período nenhum.
 *
 * Não apaga nada que já estava planejado nem conclui atividade.
 */
export function buildPlan(
  state: UserState,
  options: { from: string; days: number; sharedDays?: number },
): PlanEntry[] {
  const { availableWeekdays, dailyMinutes } = state.settings;
  const queues = pendingQueues(state);
  const out: PlanEntry[] = [];
  if (!queues.length) return out;

  const exhausted = () => queues.every((q) => q.cursor >= q.lessons.length);
  let turn = 0;

  for (let d = 0; d < options.days; d += 1) {
    if (exhausted()) break;
    const date = addDays(options.from, d);

    // 1. Quem tem período manda no próprio tempo.
    const shared: Queue[] = [];
    for (const queue of queues) {
      if (queue.cursor >= queue.lessons.length) continue;
      const governing = governingPeriod(state, queue.roadmapId, date);
      if (governing === 'shared') {
        shared.push(queue);
        continue;
      }
      if (governing === 'rest') continue;
      // Dia fora dos dias escolhidos é dia de descanso daquela trilha.
      if (allows(weekdaysOf(state, governing), date)) {
        fillFromQueue(queue, date, governing.minutesPerDay, out);
      }
    }

    // 2. O resto divide o orçamento global, revezando aula a aula. O horizonte
    // do compartilhado é curto de propósito: esticar o plano de uma trilha sem
    // período só porque outra tem um período longo encheria o calendário de
    // atividades que a usuária não pediu.
    if (!shared.length) continue;
    if (d >= (options.sharedDays ?? options.days)) continue;
    if (availableWeekdays.length && !availableWeekdays.includes(weekdayOf(date))) continue;

    let budget = dailyMinutes;
    let placedToday = 0;
    let misses = 0;
    while (budget > 0 && misses < shared.length) {
      const queue = shared[turn % shared.length]!;
      turn += 1;
      const lesson = queue.lessons[queue.cursor];
      if (!lesson) {
        misses += 1;
        continue;
      }
      if (lesson.estimatedMinutes > budget && placedToday > 0) {
        misses += 1;
        continue;
      }
      queue.cursor += 1;
      out.push({
        date,
        lessonId: lesson.id,
        roadmapId: queue.roadmapId,
        plannedMinutes: lesson.estimatedMinutes,
      });
      budget -= lesson.estimatedMinutes;
      placedToday += 1;
      misses = 0;
    }
  }

  return out;
}

/* ==========================================================================
   Projeção: o período cabe?
   ========================================================================== */

export interface PeriodOutlook {
  period: StudyPeriod;
  roadmapTitle: string;
  /** Dias válidos entre o início efetivo e o fim pretendido. */
  availableDays: number;
  capacityMinutes: number;
  remainingLessons: number;
  remainingMinutes: number;
  /** Quantas das aulas pendentes cabem até o dia final. */
  lessonsInside: number;
  fits: boolean;
  /** Dia em que a trilha terminaria mantendo esse ritmo. */
  projectedEnd: string | null;
  /** Dias corridos entre o fim pretendido e o projetado. */
  daysBeyond: number;
  /** Minutos por dia que fechariam a trilha dentro do período. */
  neededMinutesPerDay: number | null;
  /**
   * Tempo reservado que sobra todo dia porque a próxima atividade não cabe
   * nele. O planejador não parte uma atividade ao meio, então reservar 1h30
   * para atividades de 1h deixa 30min ociosos — dizer isso evita a promessa
   * falsa de que o dia inteiro foi aproveitado.
   */
  idleMinutesPerDay: number;
}

const PROJECTION_LIMIT_DAYS = 3650;

/**
 * Responde "dá ou não dá?" sem cortar conteúdo em silêncio.
 *
 * Simula a mesma distribuição do planejador, começando no maior entre o
 * início do período e hoje — projetar a partir de um passado já vencido daria
 * uma data falsamente otimista.
 */
export function outlookFor(state: UserState, period: StudyPeriod): PeriodOutlook {
  const roadmap = allRoadmaps(state).find((r) => r.id === period.roadmapId);
  const weekdays = weekdaysOf(state, period);
  const today = todayKey(state.settings.timezone);
  const start = period.from > today ? period.from : today;

  const pending = lessonsOf(state, period.roadmapId).filter((l) => !isCompleted(state, l.id));
  const remainingMinutes = pending.reduce((acc, l) => acc + l.estimatedMinutes, 0);

  const queue: Queue = { roadmapId: period.roadmapId, lessons: pending, cursor: 0 };
  const placed: PlanEntry[] = [];
  let availableDays = 0;
  let projectedEnd: string | null = null;

  for (let d = 0; d < PROJECTION_LIMIT_DAYS; d += 1) {
    if (queue.cursor >= queue.lessons.length) break;
    const date = addDays(start, d);
    if (!allows(weekdays, date)) continue;
    if (date <= period.to) availableDays += 1;
    const before = placed.length;
    fillFromQueue(queue, date, period.minutesPerDay, placed);
    if (placed.length > before) projectedEnd = date;
  }

  const inside = placed.filter((e) => e.date <= period.to);
  const lessonsInside = inside.length;
  const fits = lessonsInside >= pending.length;
  const capacityMinutes = availableDays * period.minutesPerDay;
  const usedInside = inside.reduce((acc, e) => acc + e.plannedMinutes, 0);
  // Só faz sentido falar de ocioso quando o conteúdo não acabou antes do fim:
  // se coube, a sobra do último dia é esperada e não é desperdício.
  const idleMinutesPerDay =
    !fits && availableDays > 0
      ? Math.max(0, Math.round((capacityMinutes - usedInside) / availableDays))
      : 0;

  return {
    period,
    roadmapTitle: roadmap?.title ?? period.roadmapId,
    availableDays,
    capacityMinutes,
    remainingLessons: pending.length,
    remainingMinutes,
    lessonsInside,
    fits,
    projectedEnd,
    daysBeyond: projectedEnd && projectedEnd > period.to ? diffDays(period.to, projectedEnd) : 0,
    neededMinutesPerDay:
      availableDays > 0 && !fits ? Math.ceil(remainingMinutes / availableDays) : null,
    idleMinutesPerDay,
  };
}

/** Projeção de todas as trilhas que têm período definido. */
export function outlooks(state: UserState): PeriodOutlook[] {
  return state.studyPeriods.map((p) => outlookFor(state, p));
}

/**
 * Horizonte que o planejador precisa cobrir: até o último dia do período mais
 * distante, com teto de um ano. Não vai até a data projetada — o plano para no
 * compromisso, e o que passa dele é assunto da projeção.
 */
export function planHorizonDays(state: UserState, from: string, fallback = 14): number {
  const ends = state.studyPeriods.map((p) => p.to).sort();
  const furthest = ends.at(-1);
  if (!furthest) return fallback;
  return Math.min(366, Math.max(fallback, diffDays(from, furthest) + 1));
}

/** O período desta trilha já passou do dia final? */
export function periodEnded(state: UserState, roadmapId: string, today: string): boolean {
  const end = lastPeriodEnd(state, roadmapId);
  return end !== null && end < today;
}

/* ==========================================================================
   Séries para a página de progresso
   ========================================================================== */

export function dailyMinutesSeries(
  state: UserState,
  from: string,
  days: number,
): { date: string; minutes: number; lessons: number }[] {
  const tz = state.settings.timezone;
  const minutesByDay = new Map<string, number>();
  const lessonsByDay = new Map<string, number>();

  for (const s of state.sessions) {
    const key = dateKey(new Date(s.endedAt), tz);
    minutesByDay.set(key, (minutesByDay.get(key) ?? 0) + s.minutes);
  }
  for (const p of Object.values(state.progress)) {
    const key = dateKey(new Date(p.completedAt), tz);
    lessonsByDay.set(key, (lessonsByDay.get(key) ?? 0) + 1);
  }

  return Array.from({ length: days }, (_, i) => {
    const date = addDays(from, i);
    return {
      date,
      minutes: minutesByDay.get(date) ?? 0,
      lessons: lessonsByDay.get(date) ?? 0,
    };
  });
}

export function plannedVsRealized(
  state: UserState,
  from: string,
  days: number,
): { planned: number; realized: number } {
  const to = addDays(from, days - 1);
  const planned = state.schedule
    .filter((e) => e.date >= from && e.date <= to)
    .reduce((sum, e) => sum + e.plannedMinutes, 0);
  const tz = state.settings.timezone;
  const realized = state.sessions
    .filter((s) => {
      const k = dateKey(new Date(s.endedAt), tz);
      return k >= from && k <= to;
    })
    .reduce((sum, s) => sum + s.minutes, 0);
  return { planned, realized };
}

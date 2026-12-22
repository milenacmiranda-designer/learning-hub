/**
 * Store da aplicação.
 *
 * Guarda apenas registros brutos; nenhuma métrica derivada é persistida.
 * Toda mutação grava em localStorage de forma debounced.
 */

import { create } from 'zustand';
import type {
  Lesson,
  Note,
  RoadmapGoal,
  UserProfile,
  Roadmap,
  UserSettings,
  UserState,
  VocabRecord,
} from '@/domain/types';
import { findLesson } from '@/domain/metrics';
import { applyReview, emptyRecord } from '@/domain/review';
import { addDays, dateKey, todayKey } from '@/domain/dates';
import {
  backupCurrent,
  clearState,
  createInitialState,
  loadState,
  parseImport,
  saveState,
  isFirstVisit,
} from '@/storage/persist';
import { buildDemoState } from '@/data/demo';
import { uid } from '@/domain/id';

interface Actions {
  /** Conclusão de aula. Idempotente e reversível. */
  setLessonCompleted: (lessonId: string, completed: boolean) => void;
  toggleLesson: (lessonId: string) => void;
  setLessonEvidence: (lessonId: string, evidence: string) => void;

  // timer
  attachTimer: (lessonId: string | null) => void;
  setTimerDuration: (minutes: number) => void;
  startTimer: () => void;
  /** Começa já uma sessão curta, sem mexer na duração padrão. */
  startShortSession: (lessonId: string, minutes: number) => void;
  pauseTimer: () => void;
  resetTimer: () => void;
  /** Chamado pelo tick: registra a sessão uma única vez ao completar. */
  settleTimer: () => void;
  /** Registra manualmente o tempo já decorrido e zera o cronômetro. */
  commitElapsed: () => void;
  addManualSession: (input: {
    lessonId: string | null;
    roadmapId: string | null;
    minutes: number;
    date?: string;
  }) => void;

  // planejamento
  scheduleLesson: (lessonId: string, date: string) => void;
  unschedule: (entryId: string) => void;
  rescheduleEntry: (entryId: string, date: string) => void;
  applyPlan: (
    entries: { date: string; lessonId: string; roadmapId: string; plannedMinutes: number }[],
  ) => void;
  clearPlanFrom: (date: string) => void;

  // períodos de estudo
  /** Cria ou substitui o período de uma trilha. Devolve o id. */
  saveStudyPeriod: (input: {
    id?: string;
    roadmapId: string;
    from: string;
    to: string;
    minutesPerDay: number;
    weekdays: number[];
  }) => string;
  removeStudyPeriod: (id: string) => void;

  // conteúdo
  toggleChecklist: (itemId: string) => void;
  setProject: (id: string, patch: { status?: 'todo' | 'in-progress' | 'done'; link?: string; notes?: string }) => void;
  reviewVocabulary: (id: string, correct: boolean) => void;
  toggleVocabularyFavorite: (id: string) => void;
  setVocabularySentence: (id: string, sentence: string) => void;

  // notas
  /** Links e anexos são opcionais: quase toda nota nasce só com texto. */
  addNote: (
    note: Omit<Note, 'id' | 'createdAt' | 'updatedAt' | 'links' | 'attachments'> &
      Partial<Pick<Note, 'links' | 'attachments'>>,
  ) => string;
  updateNote: (id: string, patch: Partial<Omit<Note, 'id' | 'createdAt'>>) => void;
  deleteNote: (id: string) => void;
  /** Texto vazio remove a recompensa do módulo. */
  saveReward: (moduleId: string, text: string) => void;
  /** Marca (ou desmarca) que o aviso da recompensa já foi visto. */
  setRewardSeen: (moduleId: string, seen: boolean) => void;
  /** Refazer no mesmo dia substitui a avaliação daquele dia. */
  saveAssessment: (roadmapId: string, scores: Record<string, number>) => void;
  /** Perfil: só os campos enviados mudam. */
  saveProfile: (patch: Partial<UserProfile>) => void;
  /** Objetivo de uma trilha. Objetivo vazio e sem data remove a entrada. */
  saveGoal: (roadmapId: string, patch: Partial<RoadmapGoal>) => void;

  // trilhas
  addRoadmap: (input: {
    title: string;
    subtitle: string;
    description: string;
    accent: Roadmap['accent'];
    activities: { title: string; minutes: number }[];
    startDate: string;
  }) => string;
  setRoadmapArchived: (roadmapId: string, archived: boolean) => void;

  // sistema
  updateSettings: (patch: Partial<UserSettings>) => void;
  replaceState: (state: UserState) => void;
  resetAll: () => void;
  enableDemo: () => void;
  disableDemo: () => void;
}

export type Store = UserState & Actions;

const initial = loadState().state;

/** Aplica o patch, persiste e devolve o novo estado. */
function persist(partial: Partial<UserState>, get: () => Store): Partial<UserState> {
  const { ...rest } = get();
  const next = { ...rest, ...partial } as UserState;
  saveState(stripActions(next));
  return partial;
}

/** Remove funções antes de serializar. */
function stripActions(value: UserState & Partial<Actions>): UserState {
  const clone = {} as Record<string, unknown>;
  for (const [key, v] of Object.entries(value)) {
    if (typeof v === 'function') continue;
    clone[key] = v;
  }
  return clone as unknown as UserState;
}

const DEMO_BACKUP_KEY = 'learning-hub:pre-demo';

export const useStore = create<Store>()((set, get) => ({
  ...initial,

  /* ---------------------------------------------------------------- aulas */

  setLessonCompleted: (lessonId, completed) => {
    const state = get();
    const lesson = findLesson(state, lessonId);
    if (!lesson) return;

    const progress = { ...state.progress };
    if (completed) {
      if (progress[lessonId]) return; // já concluída: não reescreve a data
      progress[lessonId] = {
        lessonId,
        roadmapId: lesson.roadmapId,
        status: 'completed',
        completedAt: new Date().toISOString(),
      };
    } else {
      delete progress[lessonId];
    }
    set(persist({ progress }, get));
  },

  toggleLesson: (lessonId) => {
    const completed = get().progress[lessonId]?.status === 'completed';
    get().setLessonCompleted(lessonId, !completed);
  },

  setLessonEvidence: (lessonId, evidence) => {
    const state = get();
    const current = state.progress[lessonId];
    if (!current) return;
    set(persist({ progress: { ...state.progress, [lessonId]: { ...current, evidence } } }, get));
  },

  /* ---------------------------------------------------------------- timer */

  attachTimer: (lessonId) => {
    const state = get();
    const lesson = lessonId ? findLesson(state, lessonId) : null;
    set(
      persist(
        {
          timer: {
            ...state.timer,
            lessonId,
            roadmapId: lesson?.roadmapId ?? null,
            // Uma sessão curta de ontem não pode encurtar a de hoje.
            durationMinutes: state.settings.timerMinutes,
            runId: null,
            startedAt: null,
            runningSince: null,
            accumulatedMs: 0,
            recordedRunId: null,
          },
        },
        get,
      ),
    );
  },

  setTimerDuration: (minutes) => {
    const state = get();
    const clamped = Math.max(1, Math.min(240, Math.round(minutes)));
    set(
      persist(
        {
          settings: { ...state.settings, timerMinutes: clamped },
          timer: {
            ...state.timer,
            durationMinutes: clamped,
            runId: null,
            startedAt: null,
            runningSince: null,
            accumulatedMs: 0,
            recordedRunId: null,
          },
        },
        get,
      ),
    );
  },

  startTimer: () => {
    const state = get();
    if (state.timer.runningSince) return;
    const now = new Date().toISOString();
    const isFreshRun = !state.timer.runId || state.timer.recordedRunId === state.timer.runId;
    set(
      persist(
        {
          timer: {
            ...state.timer,
            runId: isFreshRun ? uid('run') : state.timer.runId,
            startedAt: isFreshRun ? now : (state.timer.startedAt ?? now),
            accumulatedMs: isFreshRun ? 0 : state.timer.accumulatedMs,
            recordedRunId: isFreshRun ? null : state.timer.recordedRunId,
            runningSince: now,
          },
        },
        get,
      ),
    );
  },

  startShortSession: (lessonId, minutes) => {
    // Tempo já corrido em outra atividade é estudo feito: registra antes.
    get().commitElapsed();
    get().attachTimer(lessonId);
    set(persist({ timer: { ...get().timer, durationMinutes: minutes } }, get));
    get().startTimer();
  },

  pauseTimer: () => {
    const state = get();
    if (!state.timer.runningSince) return;
    const extra = Date.now() - new Date(state.timer.runningSince).getTime();
    set(
      persist(
        {
          timer: {
            ...state.timer,
            runningSince: null,
            accumulatedMs: state.timer.accumulatedMs + Math.max(0, extra),
          },
        },
        get,
      ),
    );
  },

  // Reset descarta: nunca registra tempo que não foi confirmado.
  resetTimer: () => {
    const state = get();
    set(
      persist(
        {
          timer: {
            ...state.timer,
            runId: null,
            startedAt: null,
            runningSince: null,
            accumulatedMs: 0,
            recordedRunId: null,
          },
        },
        get,
      ),
    );
  },

  settleTimer: () => {
    const state = get();
    const t = state.timer;
    if (!t.runningSince || !t.runId) return;
    if (t.recordedRunId === t.runId) return;

    const elapsed = t.accumulatedMs + (Date.now() - new Date(t.runningSince).getTime());
    const target = t.durationMinutes * 60_000;
    if (elapsed < target) return;

    const minutes = t.durationMinutes;
    const endedAt = new Date().toISOString();
    const session = {
      id: uid('session'),
      roadmapId: t.roadmapId,
      lessonId: t.lessonId,
      startedAt: t.startedAt ?? new Date(Date.now() - target).toISOString(),
      endedAt,
      minutes,
      source: 'timer' as const,
    };

    set(
      persist(
        {
          sessions: [...state.sessions, session],
          timer: {
            ...t,
            runningSince: null,
            accumulatedMs: target,
            recordedRunId: t.runId,
          },
        },
        get,
      ),
    );
  },

  commitElapsed: () => {
    const state = get();
    const t = state.timer;
    if (!t.runId || t.recordedRunId === t.runId) return;
    const elapsed = t.accumulatedMs + (t.runningSince ? Date.now() - new Date(t.runningSince).getTime() : 0);
    const minutes = Math.floor(elapsed / 60_000);
    if (minutes < 1) return;

    const session = {
      id: uid('session'),
      roadmapId: t.roadmapId,
      lessonId: t.lessonId,
      startedAt: t.startedAt ?? new Date(Date.now() - elapsed).toISOString(),
      endedAt: new Date().toISOString(),
      minutes,
      source: 'timer' as const,
    };

    set(
      persist(
        {
          sessions: [...state.sessions, session],
          timer: {
            ...t,
            runId: null,
            startedAt: null,
            runningSince: null,
            accumulatedMs: 0,
            recordedRunId: null,
          },
        },
        get,
      ),
    );
  },

  addManualSession: ({ lessonId, roadmapId, minutes, date }) => {
    const state = get();
    const rounded = Math.max(1, Math.min(1440, Math.round(minutes)));
    const base = date ? new Date(`${date}T18:00:00`) : new Date();
    const session = {
      id: uid('session'),
      roadmapId,
      lessonId,
      startedAt: new Date(base.getTime() - rounded * 60_000).toISOString(),
      endedAt: base.toISOString(),
      minutes: rounded,
      source: 'manual' as const,
    };
    set(persist({ sessions: [...state.sessions, session] }, get));
  },

  /* --------------------------------------------------------- planejamento */

  scheduleLesson: (lessonId, date) => {
    const state = get();
    const lesson = findLesson(state, lessonId);
    if (!lesson) return;
    if (state.schedule.some((e) => e.lessonId === lessonId && e.date === date)) return;
    set(
      persist(
        {
          schedule: [
            ...state.schedule,
            {
              id: uid('plan'),
              date,
              lessonId,
              roadmapId: lesson.roadmapId,
              plannedMinutes: lesson.estimatedMinutes,
              createdAt: new Date().toISOString(),
            },
          ],
        },
        get,
      ),
    );
  },

  unschedule: (entryId) => {
    const state = get();
    set(persist({ schedule: state.schedule.filter((e) => e.id !== entryId) }, get));
  },

  rescheduleEntry: (entryId, date) => {
    const state = get();
    set(
      persist(
        { schedule: state.schedule.map((e) => (e.id === entryId ? { ...e, date } : e)) },
        get,
      ),
    );
  },

  applyPlan: (entries) => {
    const state = get();
    const existing = new Set(state.schedule.map((e) => `${e.date}:${e.lessonId}`));
    const now = new Date().toISOString();
    const additions = entries
      .filter((e) => !existing.has(`${e.date}:${e.lessonId}`))
      .map((e, i) => ({
        id: uid(`plan${i}`),
        date: e.date,
        lessonId: e.lessonId,
        roadmapId: e.roadmapId,
        plannedMinutes: e.plannedMinutes,
        createdAt: new Date(Date.parse(now) + i).toISOString(),
      }));
    if (!additions.length) return;
    set(persist({ schedule: [...state.schedule, ...additions] }, get));
  },

  /** Remove apenas planejamento futuro e ainda não concluído. */
  clearPlanFrom: (date) => {
    const state = get();
    set(
      persist(
        {
          schedule: state.schedule.filter(
            (e) => e.date < date || state.progress[e.lessonId]?.status === 'completed',
          ),
        },
        get,
      ),
    );
  },

  /* ------------------------------------------------------- períodos */

  /**
   * Um período é um compromisso, não um agendamento: guarda de quando até
   * quando e quanto por dia. Quem transforma isso em atividades no calendário
   * é o planejador, em um passo separado e explícito.
   */
  saveStudyPeriod: ({ id, roadmapId, from, to, minutesPerDay, weekdays }) => {
    const state = get();
    // Datas invertidas são erro de digitação, não intenção: endireita em vez
    // de gravar um período que nunca contém dia nenhum.
    const [start, end] = from <= to ? [from, to] : [to, from];
    const periodId = id ?? uid('period');
    const existing = state.studyPeriods.find((p) => p.id === periodId);
    const next = {
      id: periodId,
      roadmapId,
      from: start,
      to: end,
      minutesPerDay: Math.max(5, Math.round(minutesPerDay)),
      weekdays: [...weekdays].sort(),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    set(
      persist(
        {
          studyPeriods: existing
            ? state.studyPeriods.map((p) => (p.id === periodId ? next : p))
            : [...state.studyPeriods, next],
        },
        get,
      ),
    );
    return periodId;
  },

  removeStudyPeriod: (id) => {
    const state = get();
    set(persist({ studyPeriods: state.studyPeriods.filter((p) => p.id !== id) }, get));
  },

  /* ------------------------------------------------------------- conteúdo */

  toggleChecklist: (itemId) => {
    const state = get();
    set(
      persist({ checklist: { ...state.checklist, [itemId]: !state.checklist[itemId] } }, get),
    );
  },

  setProject: (id, patch) => {
    const state = get();
    const current = state.projects[id] ?? {
      id,
      status: 'todo' as const,
      updatedAt: new Date().toISOString(),
    };
    set(
      persist(
        {
          projects: {
            ...state.projects,
            [id]: { ...current, ...patch, updatedAt: new Date().toISOString() },
          },
        },
        get,
      ),
    );
  },

  reviewVocabulary: (id, correct) => {
    const state = get();
    const record: VocabRecord = state.vocabulary[id] ?? emptyRecord(id);
    set(
      persist(
        {
          vocabulary: {
            ...state.vocabulary,
            [id]: applyReview(record, correct, state.settings.timezone),
          },
        },
        get,
      ),
    );
  },

  toggleVocabularyFavorite: (id) => {
    const state = get();
    const record = state.vocabulary[id] ?? emptyRecord(id);
    set(
      persist(
        { vocabulary: { ...state.vocabulary, [id]: { ...record, favorite: !record.favorite } } },
        get,
      ),
    );
  },

  setVocabularySentence: (id, sentence) => {
    const state = get();
    const record = state.vocabulary[id] ?? emptyRecord(id);
    const next: VocabRecord = {
      ...record,
      ownSentence: sentence,
      status: record.status === 'new' && sentence.trim() ? 'learning' : record.status,
    };
    set(persist({ vocabulary: { ...state.vocabulary, [id]: next } }, get));
  },

  /* ---------------------------------------------------------------- notas */

  addNote: (note) => {
    const state = get();
    const now = new Date().toISOString();
    const id = uid('note');
    const full = {
      links: [],
      attachments: [],
      ...note,
      id,
      createdAt: now,
      updatedAt: now,
    };
    set(persist({ notes: [full, ...state.notes] }, get));
    return id;
  },

  updateNote: (id, patch) => {
    const state = get();
    set(
      persist(
        {
          notes: state.notes.map((n) =>
            n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n,
          ),
        },
        get,
      ),
    );
  },

  deleteNote: (id) => {
    const state = get();
    set(persist({ notes: state.notes.filter((n) => n.id !== id) }, get));
  },

  saveProfile: (patch) => {
    const state = get();
    const next = { ...state.profile, ...patch };
    // Aparar aqui, e não só no formulário: o nome vai direto para a saudação,
    // e " Mi " viraria um espaço solto antes da vírgula.
    if (typeof patch.displayName === 'string') next.displayName = patch.displayName.trim();
    set(persist({ profile: next }, get));
  },

  saveReward: (moduleId, text) => {
    const state = get();
    const rewards = { ...state.profile.rewards };
    const limpo = text.trim();
    if (limpo) rewards[moduleId] = { text: limpo, seenAt: rewards[moduleId]?.seenAt ?? null };
    else delete rewards[moduleId];
    set(persist({ profile: { ...state.profile, rewards } }, get));
  },

  setRewardSeen: (moduleId, seen) => {
    const state = get();
    const reward = state.profile.rewards[moduleId];
    if (!reward) return;
    const rewards = {
      ...state.profile.rewards,
      [moduleId]: { ...reward, seenAt: seen ? new Date().toISOString() : null },
    };
    set(persist({ profile: { ...state.profile, rewards } }, get));
  },

  saveAssessment: (roadmapId, scores) => {
    const state = get();
    const date = todayKey(state.settings.timezone);
    const assessments = [
      ...state.profile.assessments.filter((a) => a.roadmapId !== roadmapId || a.date !== date),
      { roadmapId, date, scores },
    ];
    set(persist({ profile: { ...state.profile, assessments } }, get));
  },

  saveGoal: (roadmapId, patch) => {
    const state = get();
    const atual = state.profile.goals[roadmapId] ?? {
      objective: '',
      targetDate: null,
      level: null,
    };
    const goal: RoadmapGoal = { ...atual, ...patch, objective: (patch.objective ?? atual.objective).trim() };
    const goals = { ...state.profile.goals };

    // Objetivo em branco, sem data e sem nível não é um objetivo: é uma
    // entrada vazia ocupando espaço no estado exportado.
    if (!goal.objective && !goal.targetDate && !goal.level) delete goals[roadmapId];
    else goals[roadmapId] = goal;

    set(persist({ profile: { ...state.profile, goals } }, get));
  },

  /* -------------------------------------------------------------- trilhas */

  addRoadmap: ({ title, subtitle, description, accent, activities, startDate }) => {
    const state = get();
    const slug =
      title
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'trilha';
    const id = uid(`custom-${slug}`);
    const moduleId = `${id}-module-01`;
    const weekId = `${id}-week-01`;

    const lessons: Lesson[] = activities.map((a, i) => ({
      id: `${id}-lesson-${String(i + 1).padStart(2, '0')}`,
      roadmapId: id,
      moduleId,
      weekId,
      weekNumber: 1,
      order: i + 1,
      title: a.title,
      day: null,
      skill: null,
      estimatedMinutes: Math.max(5, Math.round(a.minutes)),
      objective: null,
      grammar: null,
      kind: 'custom',
    }));

    const roadmap: Roadmap = {
      id,
      slug,
      title,
      subtitle,
      shortLabel: title.slice(0, 2).toUpperCase(),
      accent,
      totalWeeks: 1,
      totalModules: 1,
      sessionsPerWeek: null,
      weeklyHours: Math.round(lessons.reduce((s, l) => s + l.estimatedMinutes, 0) / 60) || 1,
      unitLabel: 'atividades',
      description,
      source: 'criada por você',
      custom: true,
    };

    set(
      persist(
        {
          customRoadmaps: [...state.customRoadmaps, roadmap],
          customLessons: [...state.customLessons, ...lessons],
          settings: {
            ...state.settings,
            roadmapStartDates: { ...state.settings.roadmapStartDates, [id]: startDate },
          },
        },
        get,
      ),
    );
    return id;
  },

  setRoadmapArchived: (roadmapId, archived) => {
    const state = get();
    const custom = state.customRoadmaps.find((r) => r.id === roadmapId);
    if (custom) {
      set(
        persist(
          {
            customRoadmaps: state.customRoadmaps.map((r) =>
              r.id === roadmapId ? { ...r, archived } : r,
            ),
          },
          get,
        ),
      );
      return;
    }
    // Trilhas do seed são arquivadas por sombra, sem tocar no conteúdo importado.
    const shadow = state.customRoadmaps.find((r) => r.id === `shadow:${roadmapId}`);
    if (shadow) {
      set(
        persist(
          {
            customRoadmaps: state.customRoadmaps.map((r) =>
              r.id === shadow.id ? { ...r, archived } : r,
            ),
          },
          get,
        ),
      );
    }
  },

  /* -------------------------------------------------------------- sistema */

  updateSettings: (patch) => {
    const state = get();
    set(persist({ settings: { ...state.settings, ...patch } }, get));
  },

  replaceState: (next) => {
    backupCurrent('import');
    saveState(next);
    set({ ...next });
  },

  resetAll: () => {
    clearState();
    const fresh = createInitialState();
    saveState(fresh);
    set({ ...fresh });
  },

  enableDemo: () => {
    const state = get();
    if (state.settings.demoMode) return;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DEMO_BACKUP_KEY, JSON.stringify(stripActions(state)));
    }
    const demo = buildDemoState(state);
    saveState(demo);
    set({ ...demo });
  },

  disableDemo: () => {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(DEMO_BACKUP_KEY) : null;
    if (raw) {
      try {
        // Passa pela migração: a cópia pode ser de uma versão anterior do app.
        const result = parseImport(raw);
        if (!result.ok) throw new Error(result.error);
        const restored = result.state;
        localStorage.removeItem(DEMO_BACKUP_KEY);
        saveState(restored);
        set({ ...restored });
        return;
      } catch {
        /* cai no reset abaixo */
      }
    }
    const fresh = createInitialState();
    saveState(fresh);
    set({ ...fresh });
  },
}));

// O link de portfólio abre cheio. Sair da demonstração grava um estado próprio,
// então ela não volta sozinha na visita seguinte.
if (import.meta.env.VITE_DEMO_FIRST && isFirstVisit()) useStore.getState().enableDemo();

/** Conveniência para seletores que precisam só do estado puro. */
export function useUserState(): UserState {
  return useStore((s) => s as unknown as UserState);
}

export const todayOf = (state: { settings: UserSettings }) => todayKey(state.settings.timezone);
export { addDays, dateKey };

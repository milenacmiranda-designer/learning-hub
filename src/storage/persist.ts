/**
 * Persistência local versionada.
 *
 * O estado da usuária vive em localStorage sob uma chave com versão. Antes de
 * substituir qualquer coisa (importação ou reset) é gravado um backup da
 * versão anterior, para nada se perder por engano.
 *
 * O seed pedagógico NÃO é persistido: ele vem sempre do build, então corrigir
 * um roadmap e reimportar não apaga o progresso.
 */

import { z } from 'zod';
import type { UserState } from '@/domain/types';
import { DEFAULT_TIMEZONE } from '@/domain/dates';

export const STATE_VERSION = 5;
const KEY = 'learning-hub:state:v1';
const BACKUP_KEY = 'learning-hub:backup';

export function createInitialState(): UserState {
  return {
    version: STATE_VERSION,
    settings: {
      name: 'Milena',
      timezone: DEFAULT_TIMEZONE,
      timerMinutes: 25,
      availableWeekdays: [1, 2, 3, 4, 5],
      dailyMinutes: 120,
      roadmapStartDates: {},
      demoMode: false,
    },
    progress: {},
    sessions: [],
    schedule: [],
    notes: [],
    vocabulary: {},
    checklist: {},
    projects: {},
    customRoadmaps: [],
    customLessons: [],
    studyPeriods: [],
    profile: {
      displayName: '',
      avatarId: null,
      bestTime: null,
      goals: {},
      minimumMinutes: null,
      hardDay: null,
      rewards: {},
      assessments: [],
    },
    timer: {
      lessonId: null,
      roadmapId: null,
      durationMinutes: 25,
      runId: null,
      startedAt: null,
      runningSince: null,
      accumulatedMs: 0,
      recordedRunId: null,
    },
  };
}

/* --------------------------------------------------------------------------
   Validação
   -------------------------------------------------------------------------- */

const settingsSchema = z.object({
  name: z.string().min(1).max(80),
  timezone: z.string().min(1),
  timerMinutes: z.number().int().min(1).max(240),
  availableWeekdays: z.array(z.number().int().min(0).max(6)),
  dailyMinutes: z.number().int().min(10).max(720),
  roadmapStartDates: z.record(z.string()),
  demoMode: z.boolean(),
});

const lessonSchema = z.object({
  id: z.string(),
  roadmapId: z.string(),
  moduleId: z.string(),
  weekId: z.string(),
  weekNumber: z.number(),
  order: z.number(),
  title: z.string(),
  day: z.string().nullable(),
  skill: z.string().nullable(),
  estimatedMinutes: z.number().positive(),
  objective: z.string().nullable(),
  grammar: z.string().nullable(),
  kind: z.enum(['session', 'topic', 'custom']),
});

export const stateSchema = z.object({
  version: z.number(),
  settings: settingsSchema,
  progress: z.record(
    z.object({
      lessonId: z.string(),
      roadmapId: z.string(),
      status: z.literal('completed'),
      completedAt: z.string(),
      evidence: z.string().optional(),
    }),
  ),
  sessions: z.array(
    z.object({
      id: z.string(),
      roadmapId: z.string().nullable(),
      lessonId: z.string().nullable(),
      startedAt: z.string(),
      endedAt: z.string(),
      minutes: z.number().min(0).max(1440),
      source: z.enum(['timer', 'manual']),
    }),
  ),
  schedule: z.array(
    z.object({
      id: z.string(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      lessonId: z.string(),
      roadmapId: z.string(),
      plannedMinutes: z.number().min(0).max(1440),
      createdAt: z.string(),
    }),
  ),
  notes: z.array(
    z.object({
      id: z.string(),
      createdAt: z.string(),
      updatedAt: z.string(),
      title: z.string(),
      body: z.string(),
      roadmapId: z.string().nullable(),
      lessonId: z.string().nullable(),
      tags: z.array(z.string()),
      links: z.array(
        z.object({
          id: z.string(),
          url: z.string().url(),
          label: z.string(),
          addedAt: z.string(),
        }),
      ),
      attachments: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          mime: z.string(),
          bytes: z.number().int().min(0),
          width: z.number().int().min(0),
          height: z.number().int().min(0),
          addedAt: z.string(),
        }),
      ),
    }),
  ),
  vocabulary: z.record(
    z.object({
      id: z.string(),
      status: z.enum(['new', 'learning', 'review', 'mastered']),
      streak: z.number(),
      hits: z.number(),
      misses: z.number(),
      lastReviewedAt: z.string().nullable(),
      nextReviewAt: z.string().nullable(),
      favorite: z.boolean(),
      ownSentence: z.string().optional(),
    }),
  ),
  checklist: z.record(z.boolean()),
  projects: z.record(
    z.object({
      id: z.string(),
      status: z.enum(['todo', 'in-progress', 'done']),
      link: z.string().optional(),
      notes: z.string().optional(),
      updatedAt: z.string(),
    }),
  ),
  customRoadmaps: z.array(
    z.object({
      id: z.string(),
      slug: z.string(),
      title: z.string(),
      subtitle: z.string(),
      shortLabel: z.string(),
      accent: z.enum(['pink', 'sage', 'navy']),
      totalWeeks: z.number(),
      totalModules: z.number(),
      sessionsPerWeek: z.number().nullable(),
      weeklyHours: z.number(),
      unitLabel: z.string(),
      description: z.string(),
      source: z.string(),
      custom: z.boolean().optional(),
      archived: z.boolean().optional(),
    }),
  ),
  customLessons: z.array(lessonSchema),
  profile: z.object({
    displayName: z.string(),
    avatarId: z.string().nullable(),
    bestTime: z.enum(['manha', 'tarde', 'noite']).nullable(),
    goals: z.record(
      z.string(),
      z.object({
        objective: z.string(),
        targetDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .nullable(),
        level: z.enum(['iniciante', 'intermediario', 'avancado']).nullable(),
      }),
    ),
    minimumMinutes: z.number().int().min(1).max(240).nullable(),
    hardDay: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable(),
    rewards: z.record(z.object({ text: z.string(), seenAt: z.string().nullable() })),
    assessments: z.array(
      z.object({
        roadmapId: z.string(),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        scores: z.record(z.number().int().min(1).max(5)),
      }),
    ),
  }),
  studyPeriods: z.array(
    z.object({
      id: z.string(),
      roadmapId: z.string(),
      from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      minutesPerDay: z.number().int().min(5).max(1440),
      weekdays: z.array(z.number().int().min(0).max(6)),
      createdAt: z.string(),
    }),
  ),
  timer: z.object({
    lessonId: z.string().nullable(),
    roadmapId: z.string().nullable(),
    durationMinutes: z.number().min(1).max(240),
    runId: z.string().nullable(),
    startedAt: z.string().nullable(),
    runningSince: z.string().nullable(),
    accumulatedMs: z.number().min(0),
    recordedRunId: z.string().nullable(),
  }),
});

/* --------------------------------------------------------------------------
   Migrações
   -------------------------------------------------------------------------- */

type AnyState = Record<string, unknown>;

function migrate(data: AnyState): AnyState {
  let next = data;
  // Cada versão é um passo que preserva o que já existe. Sem isso, um estado
  // de antes do campo novo falharia na validação e a usuária começaria limpa.
  if (typeof next.version !== 'number') next = { ...next, version: 1 };

  // v1 -> v2: períodos de estudo por trilha.
  if ((next.version as number) < 2) {
    next = { ...next, studyPeriods: Array.isArray(next.studyPeriods) ? next.studyPeriods : [], version: 2 };
  }

  // v2 -> v3: links e prints nas notas.
  if ((next.version as number) < 3) {
    const notes = Array.isArray(next.notes) ? (next.notes as Record<string, unknown>[]) : [];
    next = {
      ...next,
      notes: notes.map((n) => ({
        ...n,
        links: Array.isArray(n.links) ? n.links : [],
        attachments: Array.isArray(n.attachments) ? n.attachments : [],
      })),
      version: 3,
    };
  }

  // v3 -> v4: perfil.
  if ((next.version as number) < 4) {
    const atual = next.profile as Record<string, unknown> | undefined;
    next = {
      ...next,
      profile: {
        displayName: typeof atual?.displayName === 'string' ? atual.displayName : '',
        avatarId: typeof atual?.avatarId === 'string' ? atual.avatarId : null,
        bestTime: null,
        goals: atual && typeof atual.goals === 'object' ? (atual.goals as object) : {},
      },
      version: 4,
    };
  }

  // v4 -> v5: mínimo para dias difíceis, recompensas e autoavaliação.
  if ((next.version as number) < 5) {
    next = {
      ...next,
      profile: {
        ...(next.profile as object),
        minimumMinutes: null,
        hardDay: null,
        rewards: {},
        assessments: [],
      },
      version: 5,
    };
  }

  return next;
}

/* --------------------------------------------------------------------------
   Leitura e escrita
   -------------------------------------------------------------------------- */

/** Ninguém usou o app neste navegador ainda. */
export function isFirstVisit(): boolean {
  return typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === null;
}

export function loadState(): { state: UserState; recovered: boolean } {
  if (typeof localStorage === 'undefined') {
    return { state: createInitialState(), recovered: false };
  }
  const raw = localStorage.getItem(KEY);
  if (!raw) return { state: createInitialState(), recovered: false };

  try {
    const migrated = migrate(JSON.parse(raw) as AnyState);
    const parsed = stateSchema.safeParse(migrated);
    if (parsed.success) {
      return { state: parsed.data as UserState, recovered: false };
    }
    // Estado corrompido: guarda o original como backup e recomeça limpo em vez
    // de deixar a aplicação quebrada.
    console.warn('Estado local inválido, iniciando limpo. Backup preservado.', parsed.error.issues);
    localStorage.setItem(`${BACKUP_KEY}:corrupted:${Date.now()}`, raw);
    return { state: createInitialState(), recovered: true };
  } catch {
    localStorage.setItem(`${BACKUP_KEY}:corrupted:${Date.now()}`, raw);
    return { state: createInitialState(), recovered: true };
  }
}

let writeTimer: ReturnType<typeof setTimeout> | null = null;

export function saveState(state: UserState): void {
  if (typeof localStorage === 'undefined') return;
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Não foi possível salvar o estado localmente.', err);
    }
  }, 180);
}

/** Backup da versão atual antes de uma operação destrutiva. */
export function backupCurrent(reason: string): void {
  if (typeof localStorage === 'undefined') return;
  const raw = localStorage.getItem(KEY);
  if (raw) localStorage.setItem(`${BACKUP_KEY}:${reason}:${Date.now()}`, raw);
}

export function exportState(state: UserState): string {
  return JSON.stringify(
    { app: 'learning-hub', exportedAt: new Date().toISOString(), state },
    null,
    2,
  );
}

export type ImportResult =
  | { ok: true; state: UserState; summary: Record<string, number> }
  | { ok: false; error: string };

/** Valida um JSON importado sem aplicá-lo: a confirmação é da usuária. */
export function parseImport(json: string): ImportResult {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return { ok: false, error: 'O arquivo não é um JSON válido.' };
  }

  const envelope = data as { app?: string; state?: unknown };
  const candidate = envelope?.state ?? data;
  const parsed = stateSchema.safeParse(migrate(candidate as AnyState));
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return {
      ok: false,
      error: `Estrutura inesperada${first ? `: ${first.path.join('.')} — ${first.message}` : '.'}`,
    };
  }

  const state = parsed.data as UserState;
  return {
    ok: true,
    state,
    summary: {
      'aulas concluídas': Object.keys(state.progress).length,
      'sessões de estudo': state.sessions.length,
      'atividades planejadas': state.schedule.length,
      notas: state.notes.length,
      'vocábulos com registro': Object.keys(state.vocabulary).length,
      'trilhas próprias': state.customRoadmaps.length,
    },
  };
}

export function clearState(): void {
  if (typeof localStorage === 'undefined') return;
  backupCurrent('reset');
  localStorage.removeItem(KEY);
}

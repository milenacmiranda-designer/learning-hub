/**
 * Tipos do domínio.
 *
 * Separação deliberada entre duas coisas:
 *  - SEED: conteúdo pedagógico importado dos Markdown. Imutável, nunca contém
 *    progresso.
 *  - ESTADO DA USUÁRIA: tudo que a Milena produz (sessões, conclusões, notas,
 *    planejamento). É o único lugar de onde as métricas saem.
 *
 * Métricas derivadas (horas, percentuais, streak) nunca são persistidas: são
 * sempre recalculadas a partir dos registros brutos.
 */

export type RoadmapId = string;
export type Accent = 'pink' | 'sage' | 'navy';

export interface Roadmap {
  id: RoadmapId;
  slug: string;
  title: string;
  subtitle: string;
  shortLabel: string;
  accent: Accent;
  totalWeeks: number;
  totalModules: number;
  sessionsPerWeek: number | null;
  weeklyHours: number;
  unitLabel: string;
  description: string;
  source: string;
  /** Trilhas criadas pela usuária não vêm de nenhum Markdown. */
  custom?: boolean;
  archived?: boolean;
}

export interface Module {
  id: string;
  roadmapId: RoadmapId;
  order: number;
  title: string;
  summary: string;
  weekRange: [number, number] | null;
  weekIds: string[];
  topics?: string[];
  project?: string | null;
}

export interface ChecklistItem {
  id: string;
  label: string;
}

export interface StudyWeek {
  id: string;
  roadmapId: RoadmapId;
  moduleId: string;
  number: number;
  title: string;
  level: string | null;
  objective: string | null;
  focus: string | null;
  grammar: string | null;
  challenge: string | null;
  sessionIds: string[];
  checklist: ChecklistItem[];
  resources: Resource[];
}

export interface Lesson {
  id: string;
  roadmapId: RoadmapId;
  moduleId: string;
  weekId: string;
  weekNumber: number;
  order: number;
  title: string;
  day: string | null;
  skill: string | null;
  estimatedMinutes: number;
  objective: string | null;
  grammar: string | null;
  kind: 'session' | 'topic' | 'custom';
}

/**
 * Estado de verificação de um link.
 *  verified      respondeu com sucesso na data da checagem
 *  inconclusive  recusou acesso automatizado ou o servidor estava instável;
 *                não é o mesmo que link morto
 *  broken        inacessível, confirmado
 *  unverified    nunca checado
 */
export type LinkVerification = 'unverified' | 'verified' | 'inconclusive' | 'broken';

export interface Resource {
  id: string;
  roadmapId: RoadmapId;
  weekId: string | null;
  label: string;
  url: string;
  type: string;
  verification: LinkVerification;
  verifiedAt: string | null;
  /** 'auto' pela checagem de rede, 'manual' quando foi conferido à mão. */
  verifiedBy: 'auto' | 'manual' | null;
  /**
   * 'general' = raiz de canal ou biblioteca, ponto de partida e não uma aula.
   * 'specific' = conteúdo único (um vídeo, um artigo).
   */
  scope: 'general' | 'specific';
  /** Título real da página, colhido na verificação. */
  verifiedTitle: string | null;
  verificationNote: string | null;
  httpStatus: number | null;
  origin: string;
  /**
   * Quando este material substitui um endereço inacessível do roadmap. O
   * Markdown original nunca é alterado: a procedência fica aqui.
   */
  replaces: {
    url: string;
    reason: string | null;
    rationale: string | null;
    substitutedAt: string | null;
    originalVerification: LinkVerification;
  } | null;
}

export interface VocabularyItem {
  id: string;
  roadmapId: RoadmapId;
  weekId: string;
  weekNumber: number;
  track: 'base' | 'professional';
  term: string;
  translation: string;
  example: string;
  category: string;
}

export interface PracticeProject {
  id: string;
  roadmapId: RoadmapId;
  moduleId: string;
  moduleOrder: number;
  title: string;
  weekNumbers: number[];
}

export interface Assessment {
  id: string;
  weekNumber: number | null;
  milestone: string;
  activity: string;
  evidence: string;
}

export interface Seed {
  schemaVersion: number;
  generatedAt: string;
  sources: { file: string; roadmapId: string }[];
  roadmaps: Roadmap[];
  modules: Module[];
  weeks: StudyWeek[];
  lessons: Lesson[];
  vocabulary: VocabularyItem[];
  projects: PracticeProject[];
  resources: Resource[];
  english: {
    dayStructure: { day: string; focus: string; structure: string; deliverable: string }[];
    verbTrack: { type: string; content: string; practice: string }[];
    contexts: { title: string; description: string }[];
    assessments: Assessment[];
  };
  figma: { sourceRules: string[] };
  report: {
    counts: Record<string, { actual: number; expected: number }>;
    discrepancies: { scope: string; message: string }[];
    substitutions: {
      original: string;
      replacement: string;
      reason: string | null;
      rationale: string | null;
      substitutedAt: string | null;
    }[];
  };
}

/* ==========================================================================
   Estado da usuária
   ========================================================================== */

export interface ProgressRecord {
  lessonId: string;
  roadmapId: RoadmapId;
  status: 'completed';
  /** ISO. Usado para calcular evolução ao longo do tempo. */
  completedAt: string;
  evidence?: string;
}

export interface StudySession {
  id: string;
  roadmapId: RoadmapId | null;
  lessonId: string | null;
  startedAt: string;
  endedAt: string;
  /** Minutos efetivamente cumpridos, nunca o valor planejado. */
  minutes: number;
  source: 'timer' | 'manual';
}

export interface ScheduleEntry {
  id: string;
  /** Data local no formato YYYY-MM-DD. */
  date: string;
  lessonId: string;
  roadmapId: RoadmapId;
  plannedMinutes: number;
  createdAt: string;
}

/** Link anexado a uma nota. A URL já chega validada: só http e https. */
export interface NoteLink {
  id: string;
  url: string;
  label: string;
  addedAt: string;
}

/**
 * Print anexado a uma nota.
 *
 * Aqui mora só o descritivo. Os bytes da imagem ficam no IndexedDB, sob o
 * mesmo `id` — localStorage tem cerca de 5 MB para tudo, e dois prints já
 * estourariam isso, levando junto todo o progresso guardado ao lado.
 */
export interface NoteAttachment {
  id: string;
  name: string;
  mime: string;
  bytes: number;
  width: number;
  height: number;
  addedAt: string;
}

export interface Note {
  id: string;
  createdAt: string;
  updatedAt: string;
  title: string;
  body: string;
  roadmapId: RoadmapId | null;
  lessonId: string | null;
  tags: string[];
  links: NoteLink[];
  attachments: NoteAttachment[];
}

export type VocabStatus = 'new' | 'learning' | 'review' | 'mastered';

export interface VocabRecord {
  id: string;
  status: VocabStatus;
  /** Quantas revisões corretas seguidas: define o próximo intervalo. */
  streak: number;
  hits: number;
  misses: number;
  lastReviewedAt: string | null;
  nextReviewAt: string | null;
  favorite: boolean;
  /** Frase própria da usuária: a evidência de produção exigida pelo roadmap. */
  ownSentence?: string;
}

export interface ProjectRecord {
  id: string;
  status: 'todo' | 'in-progress' | 'done';
  link?: string;
  notes?: string;
  updatedAt: string;
}

/** Nível declarado numa trilha. Serve para sugerir ritmo, não para julgar. */
export type SkillLevel = 'iniciante' | 'intermediario' | 'avancado';

/** Turno em que a usuária diz render melhor. */
export type BestTime = 'manha' | 'tarde' | 'noite';

/**
 * O que a usuária quer de uma trilha.
 *
 * `targetDate` é a data que importa de verdade — a reunião, a entrevista, a
 * entrega — e não se confunde com o fim do período de estudo, que é quanto ela
 * se comprometeu a estudar. A projeção compara as duas.
 */
export interface RoadmapGoal {
  objective: string;
  targetDate: string | null;
  level: SkillLevel | null;
}

/** O que ela se prometeu ao fechar um módulo. */
export interface Reward {
  text: string;
  /** Quando o aviso foi visto. null = ainda não mostrado. */
  seenAt: string | null;
}

/** Notas de 1 a 5 que ela se deu numa data, por habilidade. */
export interface SelfAssessment {
  roadmapId: RoadmapId;
  /** YYYY-MM-DD. Uma por trilha por dia: refazer no mesmo dia corrige. */
  date: string;
  scores: Record<string, number>;
}

/**
 * Perfil: o que o painel precisa saber para falar com ela, e não com um
 * usuário genérico. Fica separado de `settings`, que guarda a mecânica
 * (fuso, minutos, dias disponíveis).
 */
export interface UserProfile {
  /** Como quer ser chamada. Vazio usa `settings.name`. */
  displayName: string;
  /** Id da foto no IndexedDB, mesma caixa dos prints das notas. */
  avatarId: string | null;
  bestTime: BestTime | null;
  /** Objetivo por trilha, indexado pelo id da trilha. */
  goals: Record<string, RoadmapGoal>;
  /** Minutos que cabem num dia difícil. null = não oferece a versão curta. */
  minimumMinutes: number | null;
  /** Dia em que ela pediu a versão curta, YYYY-MM-DD. Vale só naquele dia. */
  hardDay: string | null;
  /** Recompensas, indexadas pelo id do módulo. */
  rewards: Record<string, Reward>;
  assessments: SelfAssessment[];
}

export interface UserSettings {
  name: string;
  timezone: string;
  /** Minutos padrão do Focus Time. */
  timerMinutes: number;
  /** Dias da semana disponíveis, 0 = domingo. */
  availableWeekdays: number[];
  /** Minutos disponíveis por dia de estudo. */
  dailyMinutes: number;
  roadmapStartDates: Record<RoadmapId, string>;
  /** Modo demonstração: dados ilustrativos, sempre rotulados como tal. */
  demoMode: boolean;
}

export interface TimerState {
  /** Aula vinculada, ou null para sessão livre. */
  lessonId: string | null;
  roadmapId: RoadmapId | null;
  durationMinutes: number;
  /** Identifica a corrida atual do cronômetro. */
  runId: string | null;
  /** Primeiro start desta corrida, em ISO. */
  startedAt: string | null;
  /** ISO do instante em que o relógio voltou a correr. null = pausado. */
  runningSince: string | null;
  /** Milissegundos já acumulados antes da retomada atual. */
  accumulatedMs: number;
  /** Corrida já registrada como sessão: impede contar o mesmo tempo duas vezes. */
  recordedRunId: string | null;
}

export interface StudyPeriod {
  id: string;
  roadmapId: RoadmapId;
  /** Primeiro dia do compromisso, YYYY-MM-DD. */
  from: string;
  /** Último dia pretendido, YYYY-MM-DD. É meta, não cerca: o planejador
   *  continua depois dele quando o conteúdo não couber, e avisa. */
  to: string;
  /** Tempo reservado para esta trilha em cada dia válido do período. */
  minutesPerDay: number;
  /** Dias da semana deste período (0 = domingo). Vazio = usa os dias globais. */
  weekdays: number[];
  createdAt: string;
}

export interface UserState {
  version: number;
  settings: UserSettings;
  profile: UserProfile;
  progress: Record<string, ProgressRecord>;
  sessions: StudySession[];
  schedule: ScheduleEntry[];
  notes: Note[];
  vocabulary: Record<string, VocabRecord>;
  checklist: Record<string, boolean>;
  projects: Record<string, ProjectRecord>;
  customRoadmaps: Roadmap[];
  customLessons: Lesson[];
  /** Períodos de estudo por trilha: de quando até quando, quanto por dia. */
  studyPeriods: StudyPeriod[];
  timer: TimerState;
}

/* ==========================================================================
   Métricas derivadas
   ========================================================================== */

export interface Kpis {
  minutesStudied: number;
  lessonsCompleted: number;
  studyDays: number;
}

export interface RoadmapProgress {
  roadmapId: RoadmapId;
  completedLessons: number;
  totalLessons: number;
  percent: number;
  /** Unidades concluídas: módulos no Figma, semanas no inglês. */
  unitsCompleted: number;
  totalUnits: number;
  unitLabel: string;
  minutesStudied: number;
  /** Variação em pontos percentuais nos últimos 7 dias, ou null se não há histórico suficiente. */
  delta: number | null;
}

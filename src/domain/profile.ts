/**
 * Regras do que ela declara no perfil: mínimo para dias difíceis, recompensas
 * por módulo e autoavaliação. Tudo aqui é derivado; nada é persistido.
 */

import type { RoadmapId, SelfAssessment, UserState } from './types';
import { modulesById } from './seed';
import { isCompleted, lessonsOf } from './metrics';
import { dateKey, diffDays } from './dates';

/* ------------------------------------------------------ dia difícil */

export function minutesStudiedOn(state: UserState, date: string): number {
  const tz = state.settings.timezone;
  return state.sessions
    .filter((s) => dateKey(new Date(s.endedAt), tz) === date)
    .reduce((sum, s) => sum + s.minutes, 0);
}

/* ------------------------------------------------------ recompensas */

export interface RewardUnit {
  id: string;
  title: string;
  total: number;
  done: number;
}

/** Módulos da trilha. Trilha própria tem um módulo só: ela inteira. */
export function rewardUnits(state: UserState, roadmapId: RoadmapId): RewardUnit[] {
  const units = new Map<string, RewardUnit>();
  for (const lesson of lessonsOf(state, roadmapId)) {
    const mod = modulesById.get(lesson.moduleId);
    const unit = units.get(lesson.moduleId) ?? {
      id: lesson.moduleId,
      title: mod ? `Módulo ${mod.order}: ${mod.title}` : 'Trilha inteira',
      total: 0,
      done: 0,
    };
    unit.total += 1;
    if (isCompleted(state, lesson.id)) unit.done += 1;
    units.set(lesson.moduleId, unit);
  }
  return [...units.values()];
}

export interface RewardStatus extends RewardUnit {
  text: string;
  reached: boolean;
}

export function rewardsOf(state: UserState, roadmapId: RoadmapId): RewardStatus[] {
  return rewardUnits(state, roadmapId).flatMap((unit) => {
    const reward = state.profile.rewards[unit.id];
    return reward ? [{ ...unit, text: reward.text, reached: unit.done >= unit.total }] : [];
  });
}

/** A próxima recompensa ainda não alcançada, na ordem da trilha. */
export function nextReward(state: UserState, roadmapId: RoadmapId): RewardStatus | undefined {
  return rewardsOf(state, roadmapId).find((r) => !r.reached);
}

/* --------------------------------------------------- autoavaliação */

/** De quanto em quanto tempo o app pergunta de novo. */
export const ASSESSMENT_INTERVAL_DAYS = 30;

export interface Skill {
  id: string;
  label: string;
}

const SKILLS: Record<RoadmapId, Skill[]> = {
  english: [
    { id: 'fala', label: 'Falar' },
    { id: 'escuta', label: 'Entender ouvindo' },
    { id: 'escrita', label: 'Escrever' },
    { id: 'leitura', label: 'Ler' },
  ],
  figma: [
    { id: 'auto-layout', label: 'Auto layout' },
    { id: 'componentes', label: 'Componentes' },
    { id: 'prototipo', label: 'Protótipo' },
  ],
};

export function skillsOf(roadmapId: RoadmapId): Skill[] {
  return SKILLS[roadmapId] ?? [{ id: 'geral', label: 'Domínio geral' }];
}

/** Da mais antiga para a mais recente. */
export function assessmentsOf(state: UserState, roadmapId: RoadmapId): SelfAssessment[] {
  return state.profile.assessments
    .filter((a) => a.roadmapId === roadmapId)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Só lembra quem já se avaliou uma vez: o recurso é convite, não cobrança. */
export function assessmentDue(state: UserState, roadmapId: RoadmapId, today: string): boolean {
  const last = assessmentsOf(state, roadmapId).at(-1);
  return last !== undefined && diffDays(last.date, today) >= ASSESSMENT_INTERVAL_DAYS;
}

export interface AssessmentEvolution {
  firstDate: string;
  lastDate: string;
  rows: { id: string; label: string; first: number; last: number }[];
}

/**
 * De onde ela partiu e onde está, dentro do período.
 *
 * O ponto de partida é a última avaliação até o primeiro dia; sem nenhuma
 * anterior, vale a primeira feita no período. Se nada mudou no período,
 * compara com a avaliação anterior em vez de esconder a evolução.
 */
export function assessmentEvolution(
  state: UserState,
  roadmapId: RoadmapId,
  from: string,
  to: string,
): AssessmentEvolution | null {
  const all = assessmentsOf(state, roadmapId).filter((a) => a.date <= to);
  const last = all.at(-1);
  if (!last) return null;
  const start = all.filter((a) => a.date <= from).at(-1) ?? all[0]!;
  const first = start === last ? (all.at(-2) ?? last) : start;
  return {
    firstDate: first.date,
    lastDate: last.date,
    rows: skillsOf(roadmapId).flatMap((skill) => {
      const end = last.scores[skill.id];
      if (end === undefined) return [];
      return [{ ...skill, first: first.scores[skill.id] ?? end, last: end }];
    }),
  };
}

export function describeScore(first: number, last: number): string {
  return first === last ? `${last} de 5` : `de ${first} para ${last}`;
}

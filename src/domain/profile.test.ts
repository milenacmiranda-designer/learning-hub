import { describe, expect, it } from 'vitest';

import { useStore } from '@/app/store';
import { createInitialState, STATE_VERSION, parseImport } from '@/storage/persist';
import { addDays, currentTurn, todayKey } from './dates';
import { assessmentDue, assessmentEvolution, nextReward, rewardUnits } from './profile';
import { lessonsOf } from './metrics';

function reset() {
  useStore.setState(createInitialState());
}

describe('perfil', () => {
  it('guarda o nome de tratamento sem mexer no resto', () => {
    reset();
    useStore.getState().saveProfile({ displayName: '  Mi  ' });
    const p = useStore.getState().profile;
    expect(p.displayName).toBe('Mi');
    expect(p.goals).toEqual({});
    expect(p.avatarId).toBeNull();
  });

  it('objetivo de uma trilha não interfere na outra', () => {
    reset();
    useStore.getState().saveGoal('english', { objective: 'Reunião de kickoff' });
    useStore.getState().saveGoal('figma', { level: 'iniciante' });

    const goals = useStore.getState().profile.goals;
    expect(goals.english?.objective).toBe('Reunião de kickoff');
    expect(goals.english?.level).toBeNull();
    expect(goals.figma?.level).toBe('iniciante');
  });

  it('esvaziar tudo remove a entrada em vez de deixar lixo no estado', () => {
    reset();
    useStore.getState().saveGoal('english', { objective: 'Qualquer coisa' });
    expect(useStore.getState().profile.goals.english).toBeDefined();

    useStore.getState().saveGoal('english', { objective: '   ' });
    expect(useStore.getState().profile.goals.english).toBeUndefined();
  });

  it('data-alvo sobrevive a uma edição só do objetivo', () => {
    reset();
    useStore.getState().saveGoal('english', { targetDate: '2027-03-15' });
    useStore.getState().saveGoal('english', { objective: 'Falar na reunião' });

    const goal = useStore.getState().profile.goals.english;
    expect(goal?.targetDate).toBe('2027-03-15');
    expect(goal?.objective).toBe('Falar na reunião');
  });

  it('estado sem perfil é migrado em vez de recusado', () => {
    const antigo = { ...createInitialState(), version: 3 } as Record<string, unknown>;
    delete antigo.profile;

    const result = parseImport(JSON.stringify(antigo));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.state.version).toBe(STATE_VERSION);
      expect(result.state.profile).toEqual({
        displayName: '',
        avatarId: null,
        bestTime: null,
        goals: {},
        minimumMinutes: null,
        hardDay: null,
        rewards: {},
        assessments: [],
      });
    }
  });

  it('o turno acompanha os mesmos cortes da saudação', () => {
    // Fortaleza (UTC-3): 09h, 14h e 21h locais.
    expect(['manha', 'tarde', 'noite']).toContain(currentTurn('America/Fortaleza'));
    expect(currentTurn('UTC')).toBe(
      new Date().getUTCHours() < 12 ? 'manha' : new Date().getUTCHours() < 18 ? 'tarde' : 'noite',
    );
  });
});

describe('mínimo, recompensa e autoavaliação', () => {
  it('perfil da versão anterior ganha os campos novos sem perder os antigos', () => {
    const antigo = JSON.parse(JSON.stringify(createInitialState()));
    antigo.version = 4;
    antigo.profile = {
      displayName: 'Mi',
      avatarId: 'a1',
      bestTime: 'noite',
      goals: { english: { objective: 'Kickoff', targetDate: null, level: null } },
    };
    const result = parseImport(JSON.stringify(antigo));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.profile).toMatchObject({
      displayName: 'Mi',
      avatarId: 'a1',
      bestTime: 'noite',
      goals: { english: { objective: 'Kickoff' } },
      minimumMinutes: null,
      rewards: {},
      assessments: [],
    });
  });

  it('a sessão curta não muda a duração padrão do cronômetro', () => {
    reset();
    const s = useStore.getState();
    const lesson = lessonsOf(s, 'figma')[0]!;
    s.setTimerDuration(45);
    s.startShortSession(lesson.id, 10);
    expect(useStore.getState().timer).toMatchObject({ lessonId: lesson.id, durationMinutes: 10 });
    expect(useStore.getState().timer.runningSince).not.toBeNull();
    expect(useStore.getState().settings.timerMinutes).toBe(45);

    useStore.getState().attachTimer(lesson.id);
    expect(useStore.getState().timer.durationMinutes).toBe(45);
  });

  it('a recompensa é alcançada só quando o módulo inteiro fecha', () => {
    reset();
    const unit = rewardUnits(useStore.getState(), 'figma')[0]!;
    useStore.getState().saveReward(unit.id, ' Jantar fora ');
    const aulas = lessonsOf(useStore.getState(), 'figma').filter((l) => l.moduleId === unit.id);

    aulas.slice(1).forEach((l) => useStore.getState().setLessonCompleted(l.id, true));
    expect(nextReward(useStore.getState(), 'figma')).toMatchObject({
      text: 'Jantar fora',
      done: aulas.length - 1,
    });

    useStore.getState().setLessonCompleted(aulas[0]!.id, true);
    expect(nextReward(useStore.getState(), 'figma')).toBeUndefined();

    useStore.getState().saveReward(unit.id, '  ');
    expect(useStore.getState().profile.rewards).toEqual({});
  });

  it('refazer a autoavaliação no mesmo dia corrige em vez de duplicar', () => {
    reset();
    useStore.getState().saveAssessment('english', { fala: 2 });
    useStore.getState().saveAssessment('english', { fala: 3 });
    useStore.getState().saveAssessment('figma', { componentes: 1 });
    expect(useStore.getState().profile.assessments).toHaveLength(2);
  });

  it('só pede nova avaliação a quem já fez uma, depois de 30 dias', () => {
    const state = createInitialState();
    const hoje = todayKey(state.settings.timezone);
    expect(assessmentDue(state, 'english', hoje)).toBe(false);
    const com = (dias: number) => ({
      ...state,
      profile: {
        ...state.profile,
        assessments: [{ roadmapId: 'english', date: addDays(hoje, -dias), scores: { fala: 2 } }],
      },
    });
    expect(assessmentDue(com(29), 'english', hoje)).toBe(false);
    expect(assessmentDue(com(30), 'english', hoje)).toBe(true);
  });

  it('a evolução parte da última avaliação anterior ao período', () => {
    const state = createInitialState();
    state.profile.assessments = [
      { roadmapId: 'english', date: '2026-12-10', scores: { fala: 4 } },
      { roadmapId: 'english', date: '2026-09-01', scores: { fala: 1 } },
      { roadmapId: 'english', date: '2026-10-01', scores: { fala: 2 } },
    ];
    expect(assessmentEvolution(state, 'english', '2026-11-01', '2026-12-15')?.rows).toEqual([
      { id: 'fala', label: 'Falar', first: 2, last: 4 },
    ]);
    // Sem avaliação nova no período, compara com a anterior.
    expect(assessmentEvolution(state, 'english', '2026-12-12', '2026-12-15')?.rows).toEqual([
      { id: 'fala', label: 'Falar', first: 2, last: 4 },
    ]);
    expect(assessmentEvolution(state, 'figma', '2026-11-01', '2026-12-15')).toBeNull();
  });
});

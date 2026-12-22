import { describe, expect, it } from 'vitest';
import { STATE_VERSION, createInitialState, exportState, parseImport } from './persist';
import { dateKey, formatMinutes, addDays, diffDays } from '@/domain/dates';

describe('exportação e importação', () => {
  it('reimporta o próprio export sem perder nada', () => {
    const state = createInitialState();
    state.notes.push({
      id: 'n1',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      title: 'Nota',
      body: 'Conteúdo',
      roadmapId: 'english',
      lessonId: null,
      tags: ['erro'],
      links: [
        {
          id: 'l1',
          url: 'https://www.figma.com/community',
          label: 'figma.com/community',
          addedAt: new Date().toISOString(),
        },
      ],
      attachments: [
        {
          id: 'a1',
          name: 'print.webp',
          mime: 'image/webp',
          bytes: 24_512,
          width: 1280,
          height: 720,
          addedAt: new Date().toISOString(),
        },
      ],
    });

    const result = parseImport(exportState(state));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.notes).toHaveLength(1);
    expect(result.summary['notas']).toBe(1);
  });

  it('aceita o estado puro, sem o envelope', () => {
    const result = parseImport(JSON.stringify(createInitialState()));
    expect(result.ok).toBe(true);
  });

  it('migra um estado antigo inteiro em vez de descartá-lo', () => {
    // Estado gravado na v1: sem studyPeriods, e com nota sem links nem
    // anexos. Sem migração a validação falharia e a usuária começaria do
    // zero achando que perdeu tudo.
    const antigo = { ...createInitialState(), version: 1 } as Record<string, unknown>;
    delete antigo.studyPeriods;
    antigo.notes = [
      {
        id: 'n-velha',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        title: 'Nota antiga',
        body: 'Escrita antes dos anexos existirem',
        roadmapId: null,
        lessonId: null,
        tags: [],
      },
    ];

    const result = parseImport(JSON.stringify(antigo));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.state.version).toBe(STATE_VERSION);
      expect(result.state.studyPeriods).toEqual([]);
      expect(result.state.notes[0]?.links).toEqual([]);
      expect(result.state.notes[0]?.attachments).toEqual([]);
      // E o que já existia continua lá.
      expect(result.state.notes[0]?.title).toBe('Nota antiga');
    }
  });

  it('recusa JSON inválido com mensagem clara', () => {
    const result = parseImport('isto não é json');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('JSON');
  });

  it('recusa estado com estrutura inesperada em vez de aplicar pela metade', () => {
    const broken = { ...createInitialState(), sessions: [{ id: 'x' }] };
    const result = parseImport(JSON.stringify(broken));
    expect(result.ok).toBe(false);
  });

  it('recusa duração de sessão absurda', () => {
    const state = createInitialState();
    const broken = {
      ...state,
      sessions: [
        {
          id: 's1',
          roadmapId: null,
          lessonId: null,
          startedAt: new Date().toISOString(),
          endedAt: new Date().toISOString(),
          minutes: 99_999,
          source: 'manual',
        },
      ],
    };
    expect(parseImport(JSON.stringify(broken)).ok).toBe(false);
  });
});

describe('datas', () => {
  it('calcula a chave do dia no fuso configurado', () => {
    // 2026-11-24T02:00:00Z é ainda 23/11 em Fortaleza (UTC-3)
    const instant = new Date('2026-11-24T02:00:00Z');
    expect(dateKey(instant, 'America/Fortaleza')).toBe('2026-11-23');
    expect(dateKey(instant, 'UTC')).toBe('2026-11-24');
  });

  it('soma e subtrai dias atravessando a virada do mês', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(diffDays('2026-11-01', '2026-11-24')).toBe(23);
  });

  it('formata minutos de forma legível', () => {
    expect(formatMinutes(0)).toBe('0h');
    expect(formatMinutes(45)).toBe('45min');
    expect(formatMinutes(60)).toBe('1h');
    expect(formatMinutes(150)).toBe('2h 30min');
  });
});

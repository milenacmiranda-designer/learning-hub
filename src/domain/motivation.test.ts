import { afterEach, describe, expect, it, vi } from 'vitest';

import { PHRASES, currentStep, phraseAt, saveNextStep } from './motivation';

afterEach(() => vi.unstubAllGlobals());

describe('frase de abertura', () => {
  it('muda a cada atualização e percorre o banco inteiro antes de repetir', () => {
    const guardado = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => guardado.get(k) ?? null,
      setItem: (k: string, v: string) => void guardado.set(k, v),
    });
    const vistas = PHRASES.map(() => {
      const step = currentStep();
      saveNextStep(step);
      return phraseAt(step);
    });
    expect(new Set(vistas).size).toBe(PHRASES.length);
    expect(phraseAt(currentStep())).toBe(vistas[0]);
  });

  it('sem armazenamento, ainda mostra uma frase do banco', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('bloqueado');
      },
      setItem: () => {
        throw new Error('bloqueado');
      },
    });
    saveNextStep(0);
    expect(PHRASES).toContain(phraseAt(currentStep()));
  });

  it('dá a volta no fim do banco em vez de estourar', () => {
    expect(phraseAt(PHRASES.length)).toBe(phraseAt(0));
    expect(phraseAt(-1)).toBe(phraseAt(PHRASES.length - 1));
  });

  it('nenhuma frase está duplicada no banco', () => {
    expect(new Set(PHRASES).size).toBe(PHRASES.length);
  });
});

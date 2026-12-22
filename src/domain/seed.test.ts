/**
 * Integridade do conteúdo importado.
 *
 * Estes testes existem para que uma alteração nos Markdown ou no importador
 * não perca conteúdo em silêncio.
 */

import { describe, expect, it } from 'vitest';
import { seed, lessonsByRoadmap, weeksByRoadmap, modulesByRoadmap } from './seed';

describe('seed importado dos roadmaps', () => {
  /**
   * Só uma divergência é esperada e está documentada no relatório: o módulo 08
   * do Figma descreve o projeto final em prosa, sem o rótulo "Projeto prático".
   * Qualquer divergência nova derruba este teste de propósito.
   */
  it('não registra divergências de importação além das conhecidas', () => {
    const scopes = seed.report.discrepancies.map((d) => d.scope).sort();
    expect(scopes).toEqual(['figma', 'substituição']);
    expect(seed.report.discrepancies.find((d) => d.scope === 'figma')!.message).toContain(
      'Módulo 08',
    );
  });

  it('importa os oito projetos práticos, inclusive o do módulo final', () => {
    expect(seed.projects).toHaveLength(8);
    expect(seed.projects.map((p) => p.moduleOrder)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(seed.projects[7]!.title).toContain('portfólio');
  });

  it('mantém as contagens declaradas pelo roadmap de inglês', () => {
    expect(weeksByRoadmap.english).toHaveLength(16);
    expect(modulesByRoadmap.english).toHaveLength(4);
    expect(lessonsByRoadmap.english).toHaveLength(80);
    expect(seed.vocabulary).toHaveLength(400);
    expect(seed.vocabulary.filter((v) => v.track === 'base')).toHaveLength(160);
    expect(seed.vocabulary.filter((v) => v.track === 'professional')).toHaveLength(240);
  });

  it('mantém 25 itens de vocabulário por semana', () => {
    for (let week = 1; week <= 16; week += 1) {
      const items = seed.vocabulary.filter((v) => v.weekNumber === week);
      expect(items, `semana ${week}`).toHaveLength(25);
      expect(items.filter((v) => v.track === 'base')).toHaveLength(10);
      expect(items.filter((v) => v.track === 'professional')).toHaveLength(15);
    }
  });

  it('mantém as contagens declaradas pelo roadmap de Figma', () => {
    expect(modulesByRoadmap.figma).toHaveLength(8);
    expect(weeksByRoadmap.figma).toHaveLength(10);
    expect(lessonsByRoadmap.figma!.length).toBeGreaterThan(0);
  });

  it('registra as quatro avaliações de inglês nas semanas 4, 8, 12 e 16', () => {
    expect(seed.english.assessments.map((a) => a.weekNumber)).toEqual([4, 8, 12, 16]);
  });

  it('usa IDs estáveis, com namespace de trilha e sem duplicatas', () => {
    const ids = [...seed.lessons.map((l) => l.id), ...seed.vocabulary.map((v) => v.id)];
    expect(new Set(ids).size).toBe(ids.length);
    for (const lesson of seed.lessons) {
      expect(lesson.id.startsWith(lesson.roadmapId)).toBe(true);
    }
  });

  it('carrega o estado de verificação de cada link, sem afirmar o que não checou', () => {
    expect(seed.resources.length).toBeGreaterThan(0);
    for (const resource of seed.resources) {
      expect(resource.url.startsWith('http')).toBe(true);
      // Só quem foi checado tem data; quem não foi fica explicitamente sem.
      if (resource.verification === 'unverified') {
        expect(resource.verifiedAt).toBeNull();
      } else {
        expect(resource.verifiedAt).toBeTruthy();
        expect(['auto', 'manual']).toContain(resource.verifiedBy);
      }
    }
  });

  it('marca como específico apenas o link que aponta para um conteúdo único', () => {
    const specific = seed.resources.filter((r) => r.scope === 'specific');
    // Um único endereço no material todo é um vídeo específico; o resto são
    // páginas de canal e de biblioteca.
    expect(new Set(specific.map((r) => r.url)).size).toBe(1);
    expect(specific[0]!.url).toContain('youtube.com/watch');
    expect(specific[0]!.verifiedTitle).toBeTruthy();
  });

  it('não deixa nenhum recurso inacessível depois das substituições', () => {
    expect(seed.resources.filter((r) => r.verification === 'broken')).toHaveLength(0);
    expect(seed.resources.every((r) => r.verification === 'verified')).toBe(true);
  });

  it('guarda a procedência de cada link substituído', () => {
    const substituted = seed.resources.filter((r) => r.replaces);
    expect(substituted.length).toBeGreaterThan(0);
    for (const resource of substituted) {
      expect(resource.replaces!.url).not.toBe(resource.url);
      expect(resource.replaces!.reason).toBeTruthy();
      expect(resource.replaces!.rationale).toBeTruthy();
      expect(resource.replaces!.originalVerification).toBe('broken');
      // o substituto tem de estar realmente acessível
      expect(resource.verification).toBe('verified');
    }
    expect(seed.report.substitutions.length).toBe(
      new Set(substituted.map((r) => r.replaces!.url)).size,
    );
  });

  it('não altera os Markdown de origem ao substituir', () => {
    for (const resource of seed.resources.filter((r) => r.replaces)) {
      expect(resource.origin).toMatch(/^roadmaps\//);
      expect(resource.label).toBeTruthy();
    }
  });

  it('aponta para poucos endereços distintos, porque as semanas reutilizam os mesmos canais', () => {
    const unique = new Set(seed.resources.map((r) => r.url));
    expect(unique.size).toBeLessThan(seed.resources.length);
    expect(unique.size).toBe(10);
  });

  it('dá a cada aula uma duração positiva e uma semana válida', () => {
    for (const lesson of seed.lessons) {
      expect(lesson.estimatedMinutes).toBeGreaterThan(0);
      expect(seed.weeks.some((w) => w.id === lesson.weekId)).toBe(true);
    }
  });

  it('preserva o material de apoio do inglês', () => {
    expect(seed.english.dayStructure).toHaveLength(5);
    expect(seed.english.verbTrack).toHaveLength(6);
    expect(seed.english.contexts).toHaveLength(6);
  });
});

import { describe, expect, it } from 'vitest';
import { pageEntrance } from './usePageTransition';

describe('de onde a página nova chega', () => {
  it('avançar no menu vem da direita', () => {
    expect(pageEntrance('/', '/roadmaps')).toBe('right');
    expect(pageEntrance('/', '/notes')).toBe('right');
    expect(pageEntrance('/roadmaps/figma', '/calendar')).toBe('right');
  });
  it('recuar no menu vem da esquerda', () => {
    expect(pageEntrance('/roadmaps', '/')).toBe('left');
    expect(pageEntrance('/notes', '/calendar')).toBe('left');
  });
  it('abrir algo mais específico vem de cima', () => {
    expect(pageEntrance('/roadmaps', '/roadmaps/figma')).toBe('top');
    expect(pageEntrance('/roadmaps/figma', '/study/a')).toBe('top');
    expect(pageEntrance('/study/a', '/study/b')).toBe('top');
    expect(pageEntrance('/', '/perfil')).toBe('top');
    expect(pageEntrance('/progress', '/relatorio')).toBe('top');
  });
  it('voltar para algo mais geral vem da esquerda', () => {
    expect(pageEntrance('/study/a', '/roadmaps/figma')).toBe('left');
    expect(pageEntrance('/roadmaps/figma', '/roadmaps')).toBe('left');
    expect(pageEntrance('/perfil', '/')).toBe('left');
  });
});

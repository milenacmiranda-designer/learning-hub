import { describe, expect, it } from 'vitest';

import { labelFor, safeUrl } from './links';

describe('links colados nas notas', () => {
  it('aceita http e https', () => {
    expect(safeUrl('https://www.figma.com/community')).toBe('https://www.figma.com/community');
    expect(safeUrl('http://exemplo.com/aula')).toBe('http://exemplo.com/aula');
  });

  it('completa o esquema de quem cola só o domínio', () => {
    expect(safeUrl('figma.com/community')).toBe('https://figma.com/community');
    expect(safeUrl('  youtube.com/@Figma  ')).toBe('https://youtube.com/@Figma');
  });

  it('recusa esquema que executa ou lê o disco', () => {
    expect(safeUrl('javascript:alert(1)')).toBeNull();
    expect(safeUrl('JavaScript:alert(1)')).toBeNull();
    expect(safeUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(safeUrl('file:///C:/Users/usuario/segredo.txt')).toBeNull();
    expect(safeUrl('vbscript:msgbox')).toBeNull();
  });

  it('recusa vazio e texto que não é endereço', () => {
    expect(safeUrl('')).toBeNull();
    expect(safeUrl('   ')).toBeNull();
    expect(safeUrl('anotação qualquer')).toBeNull();
    expect(safeUrl('localhost')).toBeNull();
  });

  it('encurta o rótulo para leitura', () => {
    expect(labelFor('https://www.figma.com/community')).toBe('figma.com/community');
    expect(labelFor('https://youtube.com/')).toBe('youtube.com');
  });
});

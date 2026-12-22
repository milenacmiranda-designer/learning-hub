import { describe, expect, it } from 'vitest';

import {
  addDays,
  dateKey,
  diffDays,
  formatLongDate,
  formatShortDate,
  startOfWeek,
  weekdayOf,
} from './dates';

describe('formatLongDate', () => {
  /**
   * Regressão: a versão anterior passava `timeZone` para o Intl depois de
   * deslocar a data pelo offset local, o que em qualquer fuso a oeste de
   * Greenwich (todo o Brasil) exibia o dia anterior — o dashboard mostrava
   * "Segunda-feira, 7 de dezembro" em 8 de dezembro.
   */
  it('exibe exatamente o dia da chave, sem deslocar', () => {
    expect(formatLongDate('2026-12-08')).toBe('Terça-feira, 8 de dezembro');
    expect(formatLongDate('2026-11-24')).toBe('Terça-feira, 24 de novembro');
  });

  it('não volta para o mês anterior no primeiro dia do mês', () => {
    expect(formatLongDate('2027-01-01')).toBe('Sexta-feira, 1 de janeiro');
    expect(formatLongDate('2026-03-01')).toBe('Domingo, 1 de março');
  });

  it('concorda com weekdayOf e formatShortDate para a mesma chave', () => {
    const key = '2026-12-08';
    expect(weekdayOf(key)).toBe(2); // terça
    expect(formatLongDate(key).startsWith('Terça-feira')).toBe(true);
    expect(formatShortDate(key)).toContain('8');
  });
});

describe('chaves de dia', () => {
  it('usa o fuso configurado, não o do sistema', () => {
    // 2026-12-09T01:30Z ainda é 8 de dezembro em Fortaleza (UTC-3).
    const instant = new Date('2026-12-09T01:30:00Z');
    expect(dateKey(instant, 'America/Fortaleza')).toBe('2026-12-08');
    expect(dateKey(instant, 'UTC')).toBe('2026-12-09');
  });

  it('atravessa viradas de mês e de ano', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(diffDays('2026-12-28', '2027-01-04')).toBe(7);
  });

  it('startOfWeek cai na segunda, inclusive no domingo', () => {
    expect(startOfWeek('2026-12-08')).toBe('2026-12-07'); // terça -> segunda
    expect(startOfWeek('2026-12-07')).toBe('2026-12-07'); // segunda -> ela mesma
    expect(startOfWeek('2026-12-13')).toBe('2026-12-07'); // domingo -> segunda anterior
  });
});

import { describe, expect, it } from 'vitest';

import { pdfSafe, renderReportPdf, type ReportPdfData } from './pdf';

const base: ReportPdfData = {
  name: 'Ana',
  subtitle: '1 de dez. a 15 de dez. · 15 dias',
  stats: [{ label: 'Estudado', value: '0h' }],
  plan: { text: 'Nada planejado nem registrado neste período.', percent: null },
  series: [{ minutes: 0 }],
  axis: { from: '1 de dez.', peak: 'pico: 1min', to: '15 de dez.' },
  tracks: [],
  assessments: [],
  notes: [],
  footer: 'Learning Hub',
};

const pages = (data: ReportPdfData) =>
  Number(/\/Count (\d+)/.exec(new TextDecoder('latin1').decode(renderReportPdf(data)))?.[1]);

describe('relatório em PDF', () => {
  it('gera um PDF mesmo sem nenhum registro', () => {
    expect(new TextDecoder('latin1').decode(renderReportPdf(base)).slice(0, 5)).toBe('%PDF-');
    expect(pages(base)).toBe(1);
  });

  it('continua em outra folha quando há muitas notas', () => {
    const notes = Array.from({ length: 80 }, (_, i) => ({ date: '2 de dez.', title: `Nota ${i}` }));
    expect(pages({ ...base, notes })).toBeGreaterThan(1);
  });

  it('quebra a folha quando há muitas autoavaliações', () => {
    const assessments = Array.from({ length: 12 }, (_, i) => ({
      title: `Trilha ${i}`,
      when: 'De 12 de nov. a 15 de dez.',
      rows: [{ label: 'Falar', score: 3, text: 'de 1 para 3' }],
    }));
    expect(pages({ ...base, assessments })).toBeGreaterThan(1);
  });

  it('mantém acentos e travessão, e retira o que a fonte não tem', () => {
    expect(pdfSafe('Revisão — “ação” 🎉 ok…')).toBe('Revisão — “ação” ok…');
    expect(pdfSafe('1 h')).toBe('1 h');
  });
});

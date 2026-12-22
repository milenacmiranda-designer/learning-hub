/**
 * Desenha o relatório em PDF com texto de verdade: selecionável e pesquisável.
 *
 * Só recebe dados já calculados e formatados pela tela, para que o arquivo e a
 * página nunca digam números diferentes.
 */

import { jsPDF } from 'jspdf';

export interface ReportPdfData {
  name: string;
  subtitle: string;
  stats: { label: string; value: string; hint?: string }[];
  plan: { text: string; percent: number | null; note?: string };
  series: { minutes: number }[];
  axis: { from: string; peak: string; to: string };
  tracks: { title: string; summary: string; percent: number; objective?: string; forecast: string }[];
  assessments: {
    title: string;
    when: string;
    rows: { label: string; score: number; text: string }[];
  }[];
  notes: { date: string; title: string }[];
  footer: string;
}

type Rgb = [number, number, number];

const INK: Rgb = [32, 35, 31];
const MUTED: Rgb = [89, 97, 93];
const FAINT: Rgb = [115, 121, 118];
const GREEN: Rgb = [27, 52, 38];
const TRACK: Rgb = [232, 234, 232];
const BORDER: Rgb = [225, 220, 222];

const PAGE_W = 210;
const PAGE_H = 297;
const M = 16;
const W = PAGE_W - M * 2;
const BOTTOM = PAGE_H - 18;
const PT = 0.3528;

/**
 * As fontes padrão do PDF só cobrem o alfabeto ocidental (Windows-1252). Um
 * emoji no título de uma nota sairia como lixo, então ele é retirado.
 */
export function pdfSafe(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[  -  ]/g, ' ')
    .replace(/[^\x20-\x7e¡-ÿ€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—™š›œžŸ]/g, '')
    .replace(/ {2,}/g, ' ')
    .trim();
}

export function renderReportPdf(data: ReportPdfData): ArrayBuffer {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  doc.setProperties({ title: `Progresso de ${pdfSafe(data.name)}`, creator: 'Learning Hub' });
  doc.setLanguage('pt-BR');
  let y = M;

  const font = (size: number, color: Rgb, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const lineHeight = (size: number) => size * PT * 1.4;
  const wrap = (text: string, size: number, width: number, bold = false): string[] => {
    font(size, INK, bold);
    return doc.splitTextToSize(pdfSafe(text), width) as string[];
  };
  /** Escreve a partir do topo `top` e devolve onde o texto termina. */
  const write = (lines: string[], x: number, top: number, size: number, color: Rgb, bold = false) => {
    font(size, color, bold);
    lines.forEach((line, i) => doc.text(line, x, top + size * PT + i * lineHeight(size)));
    return top + lines.length * lineHeight(size);
  };
  const ensure = (height: number) => {
    if (y + height <= BOTTOM) return;
    doc.addPage();
    y = M;
  };
  const box = (top: number, height: number, x = M, width = W) => {
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, top, width, height, 2.5, 2.5, 'S');
  };
  const bar = (top: number, percent: number) => {
    const width = W - 10;
    doc.setFillColor(...TRACK);
    doc.roundedRect(M + 5, top, width, 2, 1, 1, 'F');
    const filled = (width * Math.min(100, Math.max(0, percent))) / 100;
    if (filled <= 0) return;
    const r = Math.min(1, filled / 2);
    doc.setFillColor(...GREEN);
    doc.roundedRect(M + 5, top, filled, 2, r, r, 'F');
  };
  /** O título nunca fica sozinho no pé da folha: reserva o bloco seguinte. */
  const heading = (text: string, nextHeight: number) => {
    ensure(9 + nextHeight);
    write([pdfSafe(text)], M, y, 11.5, INK, true);
    y += 9;
  };

  write(['Learning Hub'], M, y, 9, FAINT);
  y += 6;
  y = write(wrap(`Progresso de ${data.name}`, 20, W, true), M, y, 20, INK, true);
  y = write(wrap(data.subtitle, 10, W), M, y + 1, 10, MUTED) + 4;
  doc.setDrawColor(...BORDER);
  doc.line(M, y, M + W, y);
  y += 8;

  heading('No período', 24);
  const gap = 3;
  const cell = (W - gap * (data.stats.length - 1)) / data.stats.length;
  data.stats.forEach((stat, i) => {
    const x = M + i * (cell + gap);
    box(y, 24, x, cell);
    write([pdfSafe(stat.label)], x + 4, y + 4, 8.5, FAINT);
    write([pdfSafe(stat.value)], x + 4, y + 9, 15, INK, true);
    if (stat.hint) write([pdfSafe(stat.hint)], x + 4, y + 17, 8, MUTED);
  });
  y += 32;

  const planLines = wrap(data.plan.text, 10.5, W - 10);
  const planNote = data.plan.note ? wrap(data.plan.note, 9, W - 10) : [];
  const planHeight =
    10 +
    planLines.length * lineHeight(10.5) +
    (data.plan.percent !== null ? 5 : 0) +
    (planNote.length ? 2 + planNote.length * lineHeight(9) : 0);
  heading('Planejado x realizado', planHeight);
  box(y, planHeight);
  let at = write(planLines, M + 5, y + 5, 10.5, INK);
  if (data.plan.percent !== null) {
    bar(at + 2, data.plan.percent);
    at += 5;
  }
  if (planNote.length) write(planNote, M + 5, at + 2, 9, MUTED);
  y += planHeight + 8;

  heading('Minutos por dia', 42);
  box(y, 42);
  const base = y + 33;
  const peak = Math.max(1, ...data.series.map((d) => d.minutes));
  const step = (W - 10) / Math.max(1, data.series.length);
  const barWidth = step > 1.2 ? step - 0.5 : step * 0.8;
  data.series.forEach((d, i) => {
    const height = d.minutes > 0 ? Math.max(1.5, (d.minutes / peak) * 27) : 0.6;
    doc.setFillColor(...(d.minutes > 0 ? GREEN : TRACK));
    doc.rect(M + 5 + i * step, base - height, barWidth, height, 'F');
  });
  font(8, FAINT);
  doc.text(pdfSafe(data.axis.from), M + 5, base + 5);
  doc.text(pdfSafe(data.axis.peak), PAGE_W / 2, base + 5, { align: 'center' });
  doc.text(pdfSafe(data.axis.to), PAGE_W - M - 5, base + 5, { align: 'right' });
  y += 50;

  data.tracks.forEach((track, i) => {
    const title = wrap(track.title, 11, W - 10, true);
    const summary = wrap(track.summary, 9.5, W - 10);
    const objective = track.objective ? wrap(track.objective, 9.5, W - 10) : [];
    const forecast = wrap(track.forecast, 9.5, W - 10);
    const height =
      16 +
      title.length * lineHeight(11) +
      (summary.length + objective.length + forecast.length) * lineHeight(9.5);
    if (i === 0) heading('Por trilha', height);
    else ensure(height);
    box(y, height);
    let top = write(title, M + 5, y + 5, 11, INK, true);
    top = write(summary, M + 5, top, 9.5, MUTED);
    bar(top + 1.5, track.percent);
    top += 6;
    if (objective.length) top = write(objective, M + 5, top, 9.5, INK);
    write(forecast, M + 5, top, 9.5, MUTED);
    y += height + 4;
  });
  y += 4;

  data.assessments.forEach((assessment, i) => {
    const title = wrap(assessment.title, 11, W - 10, true);
    const rowHeight = 6.5;
    const height =
      13 + title.length * lineHeight(11) + lineHeight(9) + assessment.rows.length * rowHeight;
    if (i === 0) heading('Como você se avalia', height);
    else ensure(height);
    box(y, height);
    let top = write(title, M + 5, y + 5, 11, INK, true);
    top = write([pdfSafe(assessment.when)], M + 5, top, 9, MUTED) + 2.5;
    for (const row of assessment.rows) {
      write([pdfSafe(row.label)], M + 5, top, 9.5, INK);
      for (let n = 1; n <= 5; n++) {
        doc.setFillColor(...(n <= row.score ? GREEN : TRACK));
        doc.circle(M + 70 + n * 5, top + 2.2, 1.4, 'F');
      }
      write([pdfSafe(row.text)], M + 104, top, 9.5, MUTED);
      top += rowHeight;
    }
    y += height + 4;
  });
  if (data.assessments.length) y += 4;

  data.notes.forEach((note, i) => {
    const lines = wrap(note.title, 10, W - 26);
    const height = lines.length * lineHeight(10) + 1.5;
    if (i === 0) heading(`Registros do período (${data.notes.length})`, height);
    else ensure(height);
    write([pdfSafe(note.date)], M, y, 10, FAINT);
    write(lines, M + 26, y, 10, INK);
    y += height;
  });

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    font(8, FAINT);
    doc.text(pdfSafe(data.footer), M, PAGE_H - 10);
    doc.text(`${page} de ${pages}`, PAGE_W - M, PAGE_H - 10, { align: 'right' });
  }

  return doc.output('arraybuffer');
}

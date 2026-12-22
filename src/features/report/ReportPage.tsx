/**
 * Relatório de progresso, na tela e em PDF.
 *
 * O PDF é desenhado pelo aplicativo (`pdf.ts`) e entregue como arquivo. Antes
 * saía de `window.print()`, que o iframe do claude.ai ignora sem avisar. Segue
 * com texto de verdade, selecionável; a biblioteca só é baixada nesta tela.
 */

import { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';

import { useStore } from '@/app/store';
import {
  activeRoadmaps,
  computeStreak,
  dailyMinutesSeries,
  kpisInRange,
  outlooks,
  periodsOf,
  plannedVsRealized,
  remainingMinutesOf,
  roadmapProgress,
} from '@/domain/metrics';
import { addDays, diffDays, formatMinutes, formatShortDate, todayKey } from '@/domain/dates';
import { assessmentEvolution, describeScore } from '@/domain/profile';
import { Button, cx, useToast } from '@/components/ui';
import { prepareDownloads, saveFile, saveMessage } from '@/storage/download';
import type { UserState } from '@/domain/types';

type RangeId = '30' | '90' | 'ano' | 'tudo';

const RANGES: { id: RangeId; label: string }[] = [
  { id: '30', label: 'Últimos 30 dias' },
  { id: '90', label: 'Últimos 90 dias' },
  { id: 'ano', label: 'Este ano' },
  { id: 'tudo', label: 'Desde o início' },
];

/** Primeiro dia com qualquer registro, ou hoje quando ainda não há nenhum. */
function firstRecordedDay(state: UserState, today: string): string {
  const datas = [
    ...state.sessions.map((s) => s.endedAt.slice(0, 10)),
    ...Object.values(state.progress).map((p) => p.completedAt.slice(0, 10)),
  ].sort();
  return datas[0] ?? today;
}

function rangeOf(state: UserState, range: RangeId, today: string): { from: string; to: string } {
  if (range === 'tudo') return { from: firstRecordedDay(state, today), to: today };
  if (range === 'ano') return { from: `${today.slice(0, 4)}-01-01`, to: today };
  return { from: addDays(today, -(Number(range) - 1)), to: today };
}

const loadPdf = () => import('./pdf');

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-[14px] border border-border-soft bg-white px-4 py-3.5">
      <p className="text-[12px] uppercase tracking-[0.06em] text-faint">{label}</p>
      <p className="tabular mt-1 text-[22px] font-medium text-ink">{value}</p>
      {hint ? <p className="mt-0.5 text-[12px] text-muted">{hint}</p> : null}
    </div>
  );
}

export default function ReportPage() {
  const state = useStore((s) => s) as unknown as UserState;
  const [range, setRange] = useState<RangeId>('30');

  const toast = useToast();
  const [generating, setGenerating] = useState(false);

  // Deixa tudo pronto antes do clique, para o arquivo sair na hora.
  useEffect(() => {
    prepareDownloads();
    loadPdf().catch(() => undefined);
  }, []);

  const today = todayKey(state.settings.timezone);
  const { from, to } = rangeOf(state, range, today);
  const dias = diffDays(from, to) + 1;

  const kpis = useMemo(() => kpisInRange(state, from, to), [state, from, to]);
  const streak = useMemo(() => computeStreak(state), [state]);
  const vs = useMemo(() => plannedVsRealized(state, from, dias), [state, from, dias]);
  const serie = useMemo(() => dailyMinutesSeries(state, from, dias), [state, from, dias]);
  const roadmaps = activeRoadmaps(state);
  const projecoes = useMemo(() => outlooks(state), [state]);

  const picoDiario = Math.max(1, ...serie.map((d) => d.minutes));
  const aderencia = vs.planned > 0 ? Math.round((vs.realized / vs.planned) * 100) : null;
  const nome = state.profile.displayName.trim() || state.settings.name;

  const notasDoPeriodo = state.notes.filter(
    (n) => n.createdAt.slice(0, 10) >= from && n.createdAt.slice(0, 10) <= to,
  );

  const stats = [
    { label: 'Estudado', value: formatMinutes(kpis.minutesStudied) },
    { label: 'Atividades', value: String(kpis.lessonsCompleted), hint: 'concluídas' },
    {
      label: 'Dias com estudo',
      value: `${kpis.studyDays} de ${dias}`,
      hint: `${Math.round((kpis.studyDays / dias) * 100)}% dos dias`,
    },
    { label: 'Sequência atual', value: `${streak}`, hint: 'dias seguidos, até hoje' },
  ];

  const trilhas = roadmaps.map((r) => {
    const prog = roadmapProgress(state, r.id);
    const goal = state.profile.goals[r.id];
    const periodo = periodsOf(state, r.id)[0];
    const outlook = periodo ? projecoes.find((o) => o.period.id === periodo.id) : null;
    const fim = outlook ? formatShortDate(outlook.projectedEnd ?? to) : '';
    const projecao = outlook
      ? outlook.fits
        ? ` No ritmo do período, termina em ${fim}.`
        : ` No ritmo do período, termina em ${fim}, ${outlook.daysBeyond} dias além do prazo combinado.`
      : ' Sem período definido: divide o tempo diário geral.';
    return {
      id: r.id,
      title: r.title,
      percent: prog.percent,
      summary: `${prog.completedLessons} de ${prog.totalLessons} atividades · ${prog.percent}%`,
      objective: goal?.objective
        ? `${goal.objective}${goal.targetDate ? ` (até ${formatShortDate(goal.targetDate)})` : ''}`
        : '',
      forecast: `Faltam ${formatMinutes(remainingMinutesOf(state, r.id))} de conteúdo.${projecao}`,
    };
  });

  const avaliacoes = roadmaps.flatMap((r) => {
    const evolucao = assessmentEvolution(state, r.id, from, to);
    if (!evolucao) return [];
    const { firstDate, lastDate, rows } = evolucao;
    return [
      {
        id: r.id,
        title: r.title,
        when:
          firstDate === lastDate
            ? `Avaliação de ${formatShortDate(lastDate)}`
            : `De ${formatShortDate(firstDate)} a ${formatShortDate(lastDate)}`,
        rows: rows.map((row) => ({
          label: row.label,
          score: row.last,
          text: describeScore(row.first, row.last),
        })),
      },
    ];
  });

  const subtitulo = `${formatShortDate(from)} a ${formatShortDate(to)} · ${dias} ${
    dias === 1 ? 'dia' : 'dias'
  } · emitido em ${formatShortDate(today)}`;

  async function baixarPdf() {
    setGenerating(true);
    try {
      const { renderReportPdf } = await loadPdf();
      const bytes = renderReportPdf({
        name: nome,
        subtitle: subtitulo,
        stats,
        plan: {
          text:
            vs.planned === 0 && vs.realized === 0
              ? 'Nada planejado nem registrado neste período.'
              : vs.planned === 0
                ? `${formatMinutes(vs.realized)} estudados sem plano montado para o período.`
                : `${formatMinutes(vs.realized)} realizados de ${formatMinutes(vs.planned)} planejados · ${aderencia}% do combinado`,
          percent: aderencia,
          note:
            aderencia !== null && aderencia > 100
              ? 'Você estudou além do planejado: a barra para em 100%.'
              : undefined,
        },
        series: serie,
        axis: {
          from: formatShortDate(from),
          peak: `pico: ${formatMinutes(picoDiario)}`,
          to: formatShortDate(to),
        },
        tracks: trilhas.map((t) => ({
          ...t,
          objective: t.objective ? `Objetivo: ${t.objective}` : undefined,
        })),
        assessments: avaliacoes,
        notes: notasDoPeriodo.map((n) => ({
          date: formatShortDate(n.createdAt.slice(0, 10)),
          title: n.title,
        })),
        footer: `Gerado pelo Learning Hub em ${formatShortDate(today)}`,
      });
      const outcome = await saveFile(
        `relatorio-learning-hub-${today}.pdf`,
        new Blob([bytes], { type: 'application/pdf' }),
      );
      toast(saveMessage(outcome, 'Relatório em PDF baixado.'));
    } catch {
      toast('Não deu para gerar o PDF. Recarregue a página e tente de novo.');
    } finally {
      setGenerating(false);
    }
  }

  return (
    <>
      <div className="no-print mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-medium tracking-tight text-ink">Relatório</h1>
          <p className="mt-1 text-[14px] text-muted">
            Escolha o período e baixe o arquivo pronto.
          </p>
        </div>
        <Button variant="primary" onClick={() => void baixarPdf()} disabled={generating}>
          <Download size={15} aria-hidden="true" />
          {generating ? 'Gerando…' : 'Baixar PDF'}
        </Button>
      </div>

      <div className="no-print mb-6 flex flex-wrap gap-2">
        {RANGES.map((r) => (
          <button
            key={r.id}
            type="button"
            aria-pressed={range === r.id}
            onClick={() => setRange(r.id)}
            className={cx(
              'rounded-full px-4 py-2 text-[13px] font-medium transition-colors',
              range === r.id
                ? 'bg-green-deep text-white'
                : 'bg-black/[0.04] text-muted hover:text-ink',
            )}
          >
            {r.label}
          </button>
        ))}
      </div>

      <article className="report">
        <header className="report-head mb-6 border-b border-border-soft pb-5">
          <p className="text-[12px] uppercase tracking-[0.08em] text-faint">Learning Hub</p>
          <h2 className="mt-1 text-[24px] font-medium tracking-tight text-ink">
            Progresso de {nome}
          </h2>
          <p className="mt-1 text-[13px] text-muted">
            {subtitulo}
          </p>
        </header>

        <section className="report-block mb-6">
          <h3 className="mb-3 text-[15px] font-medium text-ink">No período</h3>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {stats.map((stat) => (
              <Stat key={stat.label} {...stat} />
            ))}
          </div>
        </section>

        <section className="report-block mb-6">
          <h3 className="mb-3 text-[15px] font-medium text-ink">Planejado x realizado</h3>
          <div className="rounded-[14px] border border-border-soft bg-white px-4 py-4">
            {vs.planned === 0 && vs.realized === 0 ? (
              <p className="text-[13px] text-muted">
                Nada planejado nem registrado neste período.
              </p>
            ) : vs.planned === 0 ? (
              // Dividir por zero daria "0% do combinado", que leria como
              // fracasso justamente quando ela estudou sem plano nenhum.
              <p className="text-[14px] text-ink">
                <span className="tabular font-medium">{formatMinutes(vs.realized)}</span>{' '}
                estudados <span className="text-muted">sem plano montado para o período</span>.
              </p>
            ) : (
              <>
                <p className="text-[14px] text-ink">
                  <span className="tabular font-medium">{formatMinutes(vs.realized)}</span>{' '}
                  realizados de{' '}
                  <span className="tabular font-medium">{formatMinutes(vs.planned)}</span>{' '}
                  planejados
                  {aderencia !== null ? (
                    <span className="text-muted"> · {aderencia}% do combinado</span>
                  ) : null}
                </p>
                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-black/[0.06]">
                  <div
                    className="h-full rounded-full bg-green-deep"
                    style={{ width: `${Math.min(100, aderencia ?? 0)}%` }}
                  />
                </div>
                {aderencia !== null && aderencia > 100 ? (
                  <p className="mt-2 text-[12.5px] text-muted">
                    Você estudou além do planejado — a barra para em 100%.
                  </p>
                ) : null}
              </>
            )}
          </div>
        </section>

        <section className="report-block mb-6">
          <h3 className="mb-3 text-[15px] font-medium text-ink">Minutos por dia</h3>
          <div className="rounded-[14px] border border-border-soft bg-white px-4 pb-3 pt-4">
            <div className="flex h-[96px] items-end gap-[2px]">
              {serie.map((d) => (
                <div
                  key={d.date}
                  title={`${formatShortDate(d.date)}: ${formatMinutes(d.minutes)}`}
                  className={cx(
                    'flex-1 rounded-t-[3px]',
                    d.minutes > 0 ? 'bg-green-deep' : 'bg-black/[0.07]',
                  )}
                  style={{
                    height: d.minutes > 0 ? `${Math.max(6, (d.minutes / picoDiario) * 96)}px` : '3px',
                  }}
                />
              ))}
            </div>
            <div className="mt-2 flex justify-between text-[11px] text-faint">
              <span>{formatShortDate(from)}</span>
              <span>pico: {formatMinutes(picoDiario)}</span>
              <span>{formatShortDate(to)}</span>
            </div>
          </div>
        </section>

        <section className="report-block mb-6">
          <h3 className="mb-3 text-[15px] font-medium text-ink">Por trilha</h3>
          <div className="flex flex-col gap-3">
            {trilhas.map((t) => (
              <div key={t.id} className="rounded-[14px] border border-border-soft bg-white p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-[14px] font-medium text-ink">{t.title}</h4>
                  <span className="tabular text-[13px] text-muted">{t.summary}</span>
                </div>

                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-black/[0.06]">
                  <div
                    className="h-full rounded-full bg-green-deep"
                    style={{ width: `${t.percent}%` }}
                  />
                </div>

                {t.objective ? (
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-muted">
                    <span className="font-medium text-ink">Objetivo:</span> {t.objective}
                  </p>
                ) : null}

                <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{t.forecast}</p>
              </div>
            ))}
          </div>
        </section>

        {avaliacoes.length ? (
          <section className="report-block mb-6">
            <h3 className="mb-3 text-[15px] font-medium text-ink">Como você se avalia</h3>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {avaliacoes.map((a) => (
                <div key={a.id} className="rounded-[14px] border border-border-soft bg-white p-4">
                  <h4 className="text-[14px] font-medium text-ink">{a.title}</h4>
                  <p className="mt-0.5 text-[12px] text-muted">{a.when}</p>
                  <ul className="mt-3 flex flex-col gap-2">
                    {a.rows.map((row) => (
                      <li key={row.label} className="flex items-center gap-3 text-[13px]">
                        <span className="min-w-0 flex-1 text-ink">{row.label}</span>
                        <span aria-hidden="true" className="flex gap-1">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <span
                              key={n}
                              className={cx(
                                'h-2.5 w-2.5 rounded-full',
                                n <= row.score ? 'bg-green-deep' : 'bg-black/[0.08]',
                              )}
                            />
                          ))}
                        </span>
                        <span className="tabular w-[84px] text-right text-muted">{row.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {notasDoPeriodo.length ? (
          <section className="report-block">
            <h3 className="mb-3 text-[15px] font-medium text-ink">
              Registros do período ({notasDoPeriodo.length})
            </h3>
            <ul className="flex flex-col gap-1.5">
              {notasDoPeriodo.slice(0, 20).map((n) => (
                <li key={n.id} className="flex gap-3 text-[13px] leading-relaxed">
                  <span className="tabular shrink-0 text-faint">
                    {formatShortDate(n.createdAt.slice(0, 10))}
                  </span>
                  <span className="text-ink">{n.title}</span>
                </li>
              ))}
            </ul>
            {notasDoPeriodo.length > 20 ? (
              <p className="mt-2 text-[12px] text-faint">
                … e mais {notasDoPeriodo.length - 20} no aplicativo.
              </p>
            ) : null}
          </section>
        ) : null}

        <p className="report-foot mt-8 border-t border-border-soft pt-4 text-[11.5px] text-faint">
          Gerado em {formatShortDate(today)} pelo Learning Hub. Os dados vivem apenas neste
          navegador; este relatório é a única cópia que sai dele.
        </p>
      </article>
    </>
  );
}

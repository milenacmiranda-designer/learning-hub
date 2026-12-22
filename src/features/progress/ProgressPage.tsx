/**
 * Progresso: períodos, histórico, planejado x realizado, progresso por módulo.
 *
 * Todo gráfico tem alternativa tabular acessível. Sem dados, estado vazio
 * explícito: nenhum percentual é inventado para preencher a tela.
 */

import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Table2, BarChart3, FileDown } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/app/store';
import { modulesByRoadmap, seed } from '@/domain/seed';
import {
  activeRoadmaps,
  computeKpis,
  computeStreak,
  dailyMinutesSeries,
  lessonsOf,
  plannedVsRealized,
  roadmapProgress,
} from '@/domain/metrics';
import { addDays, formatMinutes, formatShortDate, todayKey } from '@/domain/dates';
import { Badge, Card, Divider, EmptyState, ProgressBar, cx } from '@/components/ui';
import { useSeen } from '@/components/ui/motion';
import type { UserState } from '@/domain/types';

const PERIODS = [
  { days: 7, label: '7 dias' },
  { days: 30, label: '30 dias' },
  { days: 90, label: '90 dias' },
];

/** As barras sobem da base quando o gráfico aparece e a cada troca de período. */
function Bars({ label, children }: { label: string; children: ReactNode }) {
  const [ref, seen] = useSeen<HTMLDivElement>();
  return (
    <div
      ref={ref}
      data-seen={seen}
      className="chart-bars mt-5 flex h-[180px] items-end gap-[3px]"
      role="img"
      aria-label={label}
    >
      {children}
    </div>
  );
}

export default function ProgressPage() {
  const navigate = useNavigate();
  const state = useStore((s) => s) as unknown as UserState;
  const [days, setDays] = useState(30);
  const [asTable, setAsTable] = useState(false);

  const tz = state.settings.timezone;
  const today = todayKey(tz);
  const from = addDays(today, -(days - 1));

  const kpis = useMemo(() => computeKpis(state), [state]);
  const streak = useMemo(() => computeStreak(state), [state]);
  const series = useMemo(() => dailyMinutesSeries(state, from, days), [state, from, days]);
  const totals = useMemo(() => plannedVsRealized(state, from, days), [state, from, days]);
  const roadmaps = useMemo(() => activeRoadmaps(state), [state]);

  const max = Math.max(60, ...series.map((d) => d.minutes));
  const periodMinutes = series.reduce((s, d) => s + d.minutes, 0);
  const periodLessons = series.reduce((s, d) => s + d.lessons, 0);
  const hasData = kpis.minutesStudied > 0 || kpis.lessonsCompleted > 0;

  const reviewStats = useMemo(() => {
    const values = Object.values(state.vocabulary);
    const hits = values.reduce((s, v) => s + v.hits, 0);
    const misses = values.reduce((s, v) => s + v.misses, 0);
    return {
      reviewed: values.filter((v) => v.lastReviewedAt).length,
      mastered: values.filter((v) => v.status === 'mastered').length,
      accuracy: hits + misses ? Math.round((hits / (hits + misses)) * 100) : null,
    };
  }, [state.vocabulary]);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] font-medium tracking-[-0.02em] text-ink">Progresso</h1>
          <p className="mt-2 text-[14px] text-muted">
            Tudo calculado a partir das suas sessões e conclusões reais.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Período" className="flex rounded-full border border-border bg-white p-1">
            {PERIODS.map((p) => (
              <button
                key={p.days}
                role="tab"
                aria-selected={days === p.days}
                onClick={() => setDays(p.days)}
                className={cx(
                  'rounded-full px-4 py-2 text-[13px] font-medium transition-colors',
                  days === p.days ? 'bg-green-deep text-white' : 'text-muted hover:text-ink',
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setAsTable((v) => !v)}
            aria-pressed={asTable}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-white px-4 text-[13px] font-medium text-ink transition-colors hover:border-ink/25"
          >
            {asTable ? <BarChart3 size={15} aria-hidden="true" /> : <Table2 size={15} aria-hidden="true" />}
            {asTable ? 'Ver gráfico' : 'Ver tabela'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/relatorio')}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-white px-4 text-[13px] font-medium text-ink transition-colors hover:border-ink/25"
          >
            <FileDown size={15} aria-hidden="true" />
            Exportar PDF
          </button>
        </div>
      </div>

      {!hasData ? (
        <Card className="mb-5 p-8">
          <EmptyState
            title="Ainda não há histórico"
            description="Conclua uma atividade ou registre uma sessão de estudo para os indicadores começarem a aparecer. Nada aqui é preenchido com dados fictícios."
          />
        </Card>
      ) : null}

      {/* Resumo */}
      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Horas no período', value: formatMinutes(periodMinutes) },
          { label: 'Aulas no período', value: String(periodLessons) },
          { label: 'Dias de estudo (total)', value: String(kpis.studyDays) },
          { label: 'Sequência atual', value: `${streak} dia${streak === 1 ? '' : 's'}` },
        ].map((item) => (
          <Card key={item.label} className="p-5">
            <p className="tabular text-[26px] font-medium leading-none text-ink">{item.value}</p>
            <p className="mt-2 text-[13px] text-muted">{item.label}</p>
          </Card>
        ))}
      </div>

      {/* Planejado x realizado */}
      <Card className="mb-5 p-6">
        <h2 className="text-[17px] font-medium text-ink">Planejado x realizado</h2>
        <p className="mt-1 text-[13px] text-muted">Últimos {days} dias.</p>
        <div className="mt-5 flex flex-col gap-4">
          <div>
            <div className="mb-1.5 flex justify-between text-[13px]">
              <span className="text-muted">Planejado</span>
              <span className="tabular text-ink">{formatMinutes(totals.planned)}</span>
            </div>
            <ProgressBar
              value={totals.planned ? 100 : 0}
              tone="sage"
              label="Minutos planejados no período"
            />
          </div>
          <div>
            <div className="mb-1.5 flex justify-between text-[13px]">
              <span className="text-muted">Realizado</span>
              <span className="tabular text-ink">{formatMinutes(totals.realized)}</span>
            </div>
            <ProgressBar
              value={totals.planned ? Math.min(100, (totals.realized / totals.planned) * 100) : 0}
              tone="pink"
              label="Minutos realizados no período"
            />
          </div>
        </div>
        {totals.planned === 0 ? (
          <p className="mt-4 text-[12px] text-muted">
            Nenhum planejamento neste período, então não há comparação a fazer.
          </p>
        ) : null}
      </Card>

      {/* Série diária */}
      <Card className="mb-5 p-6">
        <h2 className="text-[17px] font-medium text-ink">Minutos por dia</h2>

        {asTable ? (
          <div className="mt-4 max-h-[360px] overflow-y-auto">
            <table className="w-full border-collapse text-[13px]">
              <caption className="sr-only">Minutos estudados e aulas concluídas por dia</caption>
              <thead className="sticky top-0 bg-surface">
                <tr className="text-left text-muted">
                  <th scope="col" className="py-2 font-normal">Dia</th>
                  <th scope="col" className="py-2 font-normal">Minutos</th>
                  <th scope="col" className="py-2 font-normal">Aulas</th>
                </tr>
              </thead>
              <tbody>
                {series
                  .filter((d) => d.minutes > 0 || d.lessons > 0)
                  .reverse()
                  .map((d) => (
                    <tr key={d.date} className="border-t border-border-soft">
                      <td className="py-2 text-ink">{formatShortDate(d.date)}</td>
                      <td className="tabular py-2 text-ink">{d.minutes}</td>
                      <td className="tabular py-2 text-ink">{d.lessons}</td>
                    </tr>
                  ))}
                {series.every((d) => d.minutes === 0 && d.lessons === 0) ? (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-muted">
                      Nenhum registro neste período.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        ) : (
          <Bars
            key={days}
            label={`Minutos estudados por dia nos últimos ${days} dias. Total de ${periodMinutes} minutos.`}
          >
            {series.map((d, i) => (
              <div key={d.date} className="group relative flex h-full flex-1 items-end">
                <div
                  className={cx(
                    'chart-bar w-full rounded-t-[4px]',
                    d.minutes > 0 ? 'bg-sage group-hover:bg-green-dark' : 'bg-black/[0.05]',
                  )}
                  style={
                    {
                      height: `${Math.max(2, (d.minutes / max) * 100)}%`,
                      '--at': i / days,
                    } as CSSProperties
                  }
                  title={`${formatShortDate(d.date)}: ${d.minutes} min`}
                />
              </div>
            ))}
          </Bars>
        )}

        {!asTable ? (
          <div className="mt-2 flex justify-between text-[11px] text-faint">
            <span>{formatShortDate(from)}</span>
            <span>{formatShortDate(today)}</span>
          </div>
        ) : null}
      </Card>

      {/* Progresso por trilha e módulo */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {roadmaps.map((roadmap) => {
          const progress = roadmapProgress(state, roadmap.id);
          const modules = modulesByRoadmap[roadmap.id] ?? [];
          const lessons = lessonsOf(state, roadmap.id);
          const sage = roadmap.accent === 'sage';

          return (
            <Card key={roadmap.id} className="p-6">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-[17px] font-medium text-ink">{roadmap.title}</h2>
                <span className="tabular text-[20px] font-medium text-ink">{progress.percent}%</span>
              </div>
              <p className="mt-1 text-[13px] text-muted">
                {progress.completedLessons}/{progress.totalLessons} atividades ·{' '}
                {formatMinutes(progress.minutesStudied)} estudados
              </p>
              <ProgressBar
                value={progress.percent}
                tone={sage ? 'sage' : 'pink'}
                className="mt-3"
                label={`Progresso de ${roadmap.title}`}
              />

              {modules.length ? (
                <>
                  <Divider className="my-5" />
                  <ul className="flex flex-col gap-3">
                    {modules.map((mod) => {
                      const own = lessons.filter((l) => l.moduleId === mod.id);
                      const done = own.filter((l) => state.progress[l.id]).length;
                      const pct = own.length ? Math.round((done / own.length) * 100) : 0;
                      return (
                        <li key={mod.id}>
                          <div className="flex items-baseline justify-between gap-3 text-[13px]">
                            <span className="min-w-0 truncate text-ink">
                              {String(mod.order).padStart(2, '0')} · {mod.title}
                            </span>
                            <span className="tabular shrink-0 text-muted">
                              {done}/{own.length}
                            </span>
                          </div>
                          <ProgressBar
                            value={pct}
                            tone={sage ? 'sage' : 'pink'}
                            className="mt-1.5"
                            label={`Progresso do módulo ${mod.title}`}
                          />
                        </li>
                      );
                    })}
                  </ul>
                </>
              ) : null}
            </Card>
          );
        })}
      </div>

      {/* Revisões e avaliações */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="text-[17px] font-medium text-ink">Vocabulário e revisões</h2>
          {reviewStats.reviewed === 0 ? (
            <p className="mt-3 text-[13px] text-muted">
              Nenhuma revisão registrada ainda. Os flashcards da biblioteca alimentam esta seção.
            </p>
          ) : (
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge tone="neutral">{reviewStats.reviewed} itens revisados</Badge>
              <Badge tone="sage">{reviewStats.mastered} em domínio</Badge>
              {reviewStats.accuracy !== null ? (
                <Badge tone="pink">{reviewStats.accuracy}% de acerto</Badge>
              ) : null}
              <Badge tone="neutral">de {seed.vocabulary.length} no total</Badge>
            </div>
          )}
        </Card>

        <Card className="p-6">
          <h2 className="text-[17px] font-medium text-ink">Avaliações de inglês</h2>
          <p className="mt-1 text-[12px] text-muted">
            Marcos internos de estudo, não certificação CEFR.
          </p>
          <ul className="mt-4 flex flex-col gap-2.5">
            {seed.english.assessments.map((a) => {
              const weeksDone = seed.weeks
                .filter((w) => w.roadmapId === 'english')
                .filter((w) => w.sessionIds.every((id) => state.progress[id])).length;
              const reached = a.weekNumber !== null && weeksDone >= a.weekNumber;
              return (
                <li key={a.id} className="flex items-start justify-between gap-3">
                  <span className="min-w-0 text-[13px] text-ink">{a.activity}</span>
                  <Badge tone={reached ? 'sage' : 'neutral'}>
                    {reached ? 'disponível' : `semana ${a.weekNumber}`}
                  </Badge>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </>
  );
}

/**
 * Períodos de estudo: de quando até quando, quanto por dia, por trilha.
 *
 * O período é uma meta, não uma cerca. A tela nunca corta conteúdo em
 * silêncio para fingir que coube: quando não cabe, ela diz em que dia a
 * trilha realmente terminaria naquele ritmo e quanto por dia fecharia no
 * prazo. A decisão continua sendo da usuária.
 *
 * As edições salvam na hora, como no diálogo de configurações — a projeção
 * ao lado é recalculada do estado salvo, nunca de um rascunho.
 */

import { useState } from 'react';
import { CalendarRange, Trash2 } from 'lucide-react';

import { useStore } from '@/app/store';
import {
  Badge,
  Button,
  Divider,
  Field,
  Modal,
  NoticeBar,
  cx,
  inputClass,
  useToast,
} from '@/components/ui';
import {
  WEEKDAY_LABELS,
  addDays,
  diffDays,
  formatMinutes,
  formatShortDate,
  todayKey,
} from '@/domain/dates';
import type { PeriodOutlook } from '@/domain/metrics';
import {
  activeRoadmaps,
  buildPlan,
  outlookFor,
  periodEnded,
  periodsOf,
  planHorizonDays,
  remainingMinutesOf,
  weekdaysOf,
} from '@/domain/metrics';
import { suggestedMinutes } from '@/features/profile/ProfilePage';
import type { Roadmap } from '@/domain/types';

/** "22 de dez." dentro de uma frase que continua: o ponto da abreviação
 *  encostaria no da frase e viraria "dez..". */
function dayLabel(key: string): string {
  return formatShortDate(key).replace(/\.$/, '');
}

/**
 * Confronto entre o ritmo atual e a data que importa de verdade, escrita no
 * perfil. O fim do período é quanto ela se comprometeu a estudar; a data-alvo
 * é a reunião, a entrevista, a entrega. Chegar no primeiro e perder o segundo
 * é exatamente o que ela precisa ver antes de acontecer.
 */
function TargetLine({ target, projectedEnd }: { target: string; projectedEnd: string | null }) {
  if (!projectedEnd) return null;
  const chega = projectedEnd <= target;
  return (
    <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
      <span className={cx('font-medium', chega ? 'text-green-deep' : 'text-ink')}>
        {chega ? 'Chega a tempo' : 'Não chega a tempo'}
      </span>{' '}
      do que você marcou para {dayLabel(target)}
      {chega ? '.' : `, por ${diffDays(target, projectedEnd)} dias.`}
    </p>
  );
}

function OutlookLine({ outlook, ended }: { outlook: PeriodOutlook; ended: boolean }) {
  if (ended && outlook.remainingLessons) {
    return (
      <p className="text-[12.5px] leading-relaxed text-muted">
        <span className="font-medium text-ink">Período encerrado</span> em{' '}
        {dayLabel(outlook.period.to)}, com {outlook.remainingLessons} atividades ainda pendentes.
        Enquanto as datas não mudarem, esta trilha não entra em plano nenhum.
      </p>
    );
  }

  if (!outlook.remainingLessons) {
    return (
      <p className="text-[12.5px] leading-relaxed text-muted">
        Nada pendente nesta trilha: tudo já está concluído.
      </p>
    );
  }

  if (outlook.fits) {
    return (
      <p className="text-[12.5px] leading-relaxed text-muted">
        <span className="font-medium text-green-deep">Cabe.</span> As{' '}
        {outlook.remainingLessons} atividades pendentes entram em{' '}
        {outlook.availableDays} dias de estudo, terminando em{' '}
        {outlook.projectedEnd ? dayLabel(outlook.projectedEnd) : '—'}.
      </p>
    );
  }

  return (
    <p className="text-[12.5px] leading-relaxed text-muted">
      <span className="font-medium text-ink">
        Cabem {outlook.lessonsInside} das {outlook.remainingLessons} atividades
      </span>{' '}
      até {dayLabel(outlook.period.to)}. Nesse ritmo a trilha termina em{' '}
      {outlook.projectedEnd ? dayLabel(outlook.projectedEnd) : '—'}, {outlook.daysBeyond}{' '}
      dias além do seu fim. Para fechar no prazo seriam{' '}
      {outlook.neededMinutesPerDay ? formatMinutes(outlook.neededMinutesPerDay) : '—'} por dia.
      {outlook.idleMinutesPerDay >= 10 ? (
        <>
          {' '}
          Sobram cerca de {formatMinutes(outlook.idleMinutesPerDay)} por dia: a atividade seguinte
          não cabe no que resta, e nenhuma é partida ao meio.
        </>
      ) : null}
    </p>
  );
}

function RoadmapRow({ roadmap }: { roadmap: Roadmap }) {
  const state = useStore();
  const savePeriod = useStore((s) => s.saveStudyPeriod);
  const removePeriod = useStore((s) => s.removeStudyPeriod);

  const today = todayKey(state.settings.timezone);
  const period = periodsOf(state, roadmap.id)[0];
  const remaining = remainingMinutesOf(state, roadmap.id);
  const goalTarget = state.profile.goals[roadmap.id]?.targetDate ?? null;

  /**
   * Começa do que ela já contou no perfil: a data que importa vira o fim do
   * período, e o nível declarado vira o ritmo. São sugestões — os dois campos
   * continuam editáveis logo abaixo.
   */
  function create() {
    const goal = state.profile.goals[roadmap.id];
    const alvoFuturo = goal?.targetDate && goal.targetDate > today ? goal.targetDate : null;
    savePeriod({
      roadmapId: roadmap.id,
      from: today,
      to: alvoFuturo ?? addDays(today, 14),
      minutesPerDay: suggestedMinutes(goal?.level ?? null) ?? 90,
      weekdays: state.settings.availableWeekdays,
    });
  }

  if (!period) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-border-soft bg-white px-4 py-3.5">
        <div className="min-w-0">
          <p className="text-[14px] font-medium text-ink">{roadmap.title}</p>
          <p className="text-[12.5px] text-muted">
            Sem período. Usa o tempo diário geral, dividido com as outras trilhas.
            {remaining > 0 ? ` Faltam ${formatMinutes(remaining)} de conteúdo.` : ''}
          </p>
        </div>
        <Button size="sm" onClick={create}>
          <CalendarRange size={15} aria-hidden="true" /> Definir período
        </Button>
      </div>
    );
  }

  const outlook = outlookFor(state, period);
  const weekdays = weekdaysOf(state, period);
  const ended = periodEnded(state, roadmap.id, today);

  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-border bg-white px-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <p className="text-[14px] font-medium text-ink">{roadmap.title}</p>
          <Badge tone={ended ? 'neutral' : outlook.fits ? 'sage' : 'pink'}>
            {ended ? 'encerrado' : outlook.fits ? 'cabe no prazo' : 'passa do prazo'}
          </Badge>
        </div>
        <button
          type="button"
          onClick={() => removePeriod(period.id)}
          className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[12.5px] text-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink"
        >
          <Trash2 size={14} aria-hidden="true" /> Remover período
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Field label="De">
          {(p) => (
            <input
              {...p}
              type="date"
              className={inputClass}
              value={period.from}
              onChange={(e) =>
                e.target.value && savePeriod({ ...period, from: e.target.value })
              }
            />
          )}
        </Field>
        <Field label="Até">
          {(p) => (
            <input
              {...p}
              type="date"
              className={inputClass}
              value={period.to}
              onChange={(e) => e.target.value && savePeriod({ ...period, to: e.target.value })}
            />
          )}
        </Field>
        <Field label="Minutos por dia" hint={formatMinutes(period.minutesPerDay)}>
          {(p) => (
            <input
              {...p}
              type="number"
              min={5}
              max={1440}
              step={15}
              className={inputClass}
              value={period.minutesPerDay}
              onChange={(e) =>
                savePeriod({ ...period, minutesPerDay: Number(e.target.value) || 5 })
              }
            />
          )}
        </Field>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-[13px] font-medium text-ink">Dias desta trilha</legend>
        <div className="flex flex-wrap gap-1.5">
          {WEEKDAY_LABELS.map((label, index) => {
            const active = weekdays.includes(index);
            return (
              <button
                key={label}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  savePeriod({
                    ...period,
                    weekdays: active
                      ? weekdays.filter((d) => d !== index)
                      : [...weekdays, index].sort(),
                  })
                }
                className={cx(
                  'h-9 w-11 rounded-full border text-[12.5px] font-medium transition-colors',
                  active
                    ? 'border-transparent bg-green-deep text-white'
                    : 'border-border bg-white text-muted hover:text-ink',
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <OutlookLine outlook={outlook} ended={ended} />
      {goalTarget && !ended ? (
        <TargetLine target={goalTarget} projectedEnd={outlook.projectedEnd} />
      ) : null}
    </div>
  );
}

export default function StudyPeriodsDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const state = useStore();
  const applyPlan = useStore((s) => s.applyPlan);
  const toast = useToast();
  const [generated, setGenerated] = useState<string | null>(null);

  const today = todayKey(state.settings.timezone);
  const roadmaps = activeRoadmaps(state);

  function generate() {
    const days = planHorizonDays(state, today);
    // sharedDays mantém em duas semanas quem não tem período: o compromisso de
    // uma trilha não é motivo para encher o calendário da outra.
    const entries = buildPlan(state, { from: today, days, sharedDays: 14 });
    if (!entries.length) {
      toast('Nada a planejar: tudo já está concluído ou agendado.');
      return;
    }
    applyPlan(entries);
    const last = entries.map((e) => e.date).sort().at(-1)!;
    setGenerated(`${entries.length} atividades até ${formatShortDate(last)}`);
    toast(`${entries.length} atividades distribuídas até ${formatShortDate(last)}.`);
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Períodos de estudo"
      description="Defina de quando até quando e quanto por dia em cada trilha. Trilha com período tem tempo próprio; as outras dividem o tempo diário geral."
      width={660}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[12.5px] text-muted">
            {generated ?? 'As mudanças salvam sozinhas.'}
          </span>
          <div className="flex gap-2">
            <Button size="sm" onClick={onClose}>
              Fechar
            </Button>
            <Button size="sm" variant="primary" onClick={generate}>
              Gerar plano
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        {roadmaps.map((r) => (
          <RoadmapRow key={r.id} roadmap={r} />
        ))}

        <Divider />

        <NoticeBar tone="info">
          O plano para no último dia de cada período — o calendário recebe só o que você se
          comprometeu a fazer. Nada de conteúdo é descartado: o que não coube continua pendente,
          e a projeção acima mostra em que dia a trilha terminaria mantendo esse ritmo.
        </NoticeBar>
      </div>
    </Modal>
  );
}

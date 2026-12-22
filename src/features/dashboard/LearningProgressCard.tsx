/**
 * Learning Progress — card horizontal único com três KPIs lado a lado.
 * Horas, aulas e dias saem sempre dos registros reais.
 */

import { BookOpen, CalendarDays, Clock, TrendingUp } from 'lucide-react';
import { Card, CardHeader, IconChip, Menu } from '@/components/ui';
import { RollingValue } from '@/components/ui/motion';
import type { Kpis } from '@/domain/types';

function Kpi({
  icon,
  value,
  label,
  hint,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
  hint?: string;
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-4 px-1">
      <IconChip tone="pink" size={46} pop>
        {icon}
      </IconChip>
      <div className="min-w-0">
        <div className="tabular text-[38px] leading-none font-medium text-ink">
          <RollingValue value={value} />
        </div>
        <div className="mt-1.5 truncate text-[14px] text-muted" title={hint ?? label}>
          {label}
        </div>
      </div>
    </div>
  );
}

export default function LearningProgressCard({
  kpis,
  onOpenProgress,
  periodLabel,
}: {
  kpis: Kpis;
  onOpenProgress: () => void;
  periodLabel: string;
}) {
  const hours = kpis.minutesStudied / 60;
  const hoursLabel =
    kpis.minutesStudied === 0
      ? '0h'
      : hours >= 10
        ? `${Math.round(hours)}h`
        : `${hours.toFixed(1).replace('.0', '').replace('.', ',')}h`;

  return (
    <Card className="p-6" aria-labelledby="learning-progress-title">
      <CardHeader
        titleId="learning-progress-title"
        icon={<TrendingUp size={19} strokeWidth={2} aria-hidden="true" />}
        title="Learning Progress"
        subtitle={periodLabel}
        action={
          <Menu
            label="Opções de Learning Progress"
            items={[{ label: 'Ver progresso detalhado', onSelect: onOpenProgress }]}
          />
        }
      />

      <div className="mt-6 flex flex-col divide-y divide-border-soft sm:flex-row sm:divide-x sm:divide-y-0">
        <div className="pb-4 sm:pb-0 sm:pr-4">
          <Kpi
            icon={<Clock size={21} strokeWidth={1.9} aria-hidden="true" />}
            value={hoursLabel}
            label="Horas estudadas"
            hint="Soma das sessões realmente concluídas"
          />
        </div>
        <div className="py-4 sm:px-4 sm:py-0">
          <Kpi
            icon={<BookOpen size={21} strokeWidth={1.9} aria-hidden="true" />}
            value={String(kpis.lessonsCompleted).padStart(2, '0')}
            label="Aulas concluídas"
            hint="Atividades distintas marcadas como concluídas"
          />
        </div>
        <div className="pt-4 sm:pl-4 sm:pt-0">
          <Kpi
            icon={<CalendarDays size={21} strokeWidth={1.9} aria-hidden="true" />}
            value={String(kpis.studyDays).padStart(2, '0')}
            label="Dias de estudo"
            hint="Dias distintos com estudo confirmado"
          />
        </div>
      </div>
    </Card>
  );
}

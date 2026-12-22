import { useState } from 'react';

import { useStore } from '@/app/store';
import { Badge, Button, cx, useToast } from '@/components/ui';
import { formatShortDate, todayKey } from '@/domain/dates';
import { assessmentDue, assessmentsOf, skillsOf } from '@/domain/profile';
import type { UserState } from '@/domain/types';

const NOTAS = [1, 2, 3, 4, 5];

export default function AssessmentEditor({
  roadmapId,
  roadmapTitle,
}: {
  roadmapId: string;
  roadmapTitle: string;
}) {
  const state = useStore((s) => s) as unknown as UserState;
  const saveAssessment = useStore((s) => s.saveAssessment);
  const toast = useToast();
  // Começa em branco: ver as notas antigas já marcadas puxaria a resposta.
  const [notas, setNotas] = useState<Record<string, number>>({});

  const skills = skillsOf(roadmapId);
  const ultima = assessmentsOf(state, roadmapId).at(-1);
  const vencida = assessmentDue(state, roadmapId, todayKey(state.settings.timezone));
  const completa = skills.every((s) => notas[s.id] !== undefined);

  return (
    <section>
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="text-[14px] font-medium text-ink">Como você se avalia hoje</h4>
        {vencida ? <Badge>hora de refazer</Badge> : null}
      </div>
      <p className="mt-1 text-[12.5px] text-muted">
        1 é “ainda travo”, 5 é “faço sem pensar”.{' '}
        {ultima
          ? `Você se avaliou em ${formatShortDate(ultima.date)} e o app lembra de refazer todo mês.`
          : 'Depois da primeira vez, o app lembra de refazer todo mês.'}
      </p>

      <div className="mt-3 flex flex-col gap-2.5">
        {skills.map((skill) => {
          const anterior = ultima?.scores[skill.id];
          return (
            <div key={skill.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
              <div className="min-w-[130px]">
                <p className="text-[13px] text-ink">{skill.label}</p>
                {anterior !== undefined ? (
                  <p className="text-[12px] text-muted">da última vez: {anterior}</p>
                ) : null}
              </div>
              <div
                role="group"
                aria-label={`${roadmapTitle}, ${skill.label}: nota de 1 a 5`}
                className="flex gap-1.5"
              >
                {NOTAS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={notas[skill.id] === n}
                    onClick={() => setNotas((atual) => ({ ...atual, [skill.id]: n }))}
                    className={cx(
                      'tabular h-10 w-10 rounded-full text-[13px] font-medium transition-colors',
                      notas[skill.id] === n
                        ? 'bg-green-deep text-white'
                        : 'bg-black/[0.04] text-muted hover:text-ink',
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <Button
        className="mt-4"
        size="sm"
        disabled={!completa}
        onClick={() => {
          saveAssessment(roadmapId, notas);
          setNotas({});
          toast('Autoavaliação guardada. Ela aparece no relatório.');
        }}
      >
        Salvar autoavaliação
      </Button>
    </section>
  );
}

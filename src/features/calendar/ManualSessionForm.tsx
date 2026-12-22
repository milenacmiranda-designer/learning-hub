/** Registro de estudo feito fora do cronômetro. Calendário e menu rápido usam o mesmo. */

import { useState } from 'react';
import { useStore } from '@/app/store';
import { Button, Field, inputClass, useToast } from '@/components/ui';
import { activeRoadmaps } from '@/domain/metrics';
import type { UserState } from '@/domain/types';

export default function ManualSessionForm({
  date,
  dateLabel = `em ${date}`,
  primary = false,
  onSaved,
}: {
  date: string;
  dateLabel?: string;
  primary?: boolean;
  onSaved?: () => void;
}) {
  const state = useStore((s) => s) as unknown as UserState;
  const addManualSession = useStore((s) => s.addManualSession);
  const toast = useToast();
  const [minutes, setMinutes] = useState(30);
  const [roadmapId, setRoadmapId] = useState('');

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (minutes < 1) return;
        addManualSession({ lessonId: null, roadmapId: roadmapId || null, minutes, date });
        toast(`${minutes} min registrados ${dateLabel}.`);
        onSaved?.();
      }}
    >
      <Field label="Trilha">
        {(p) => (
          <select
            {...p}
            className={inputClass}
            value={roadmapId}
            onChange={(e) => setRoadmapId(e.target.value)}
          >
            <option value="">Sessão livre</option>
            {activeRoadmaps(state).map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Minutos">
        {(p) => (
          <input
            {...p}
            type="number"
            min={1}
            max={600}
            className={inputClass}
            value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value))}
          />
        )}
      </Field>
      <Button type="submit" variant={primary ? 'primary' : 'secondary'}>
        Registrar sessão
      </Button>
    </form>
  );
}

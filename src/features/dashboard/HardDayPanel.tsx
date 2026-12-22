/**
 * Dia difícil: troca o plano inteiro por uma sessão curta.
 *
 * As atividades têm cerca de uma hora, então nenhuma "cabe" em 10 minutos. O
 * combinado é outro: abrir a próxima e estudar o mínimo, sem precisar terminar.
 */

import { useNavigate } from 'react-router-dom';
import { Check, Play, Sprout } from 'lucide-react';

import { useStore } from '@/app/store';
import { Button } from '@/components/ui';
import { formatMinutes, todayKey } from '@/domain/dates';
import { nextUpLesson } from '@/domain/metrics';
import { minutesStudiedOn } from '@/domain/profile';
import type { UserState } from '@/domain/types';

export default function HardDayPanel() {
  const state = useStore((s) => s) as unknown as UserState;
  const saveProfile = useStore((s) => s.saveProfile);
  const startShortSession = useStore((s) => s.startShortSession);
  const navigate = useNavigate();

  const { minimumMinutes: minimo, hardDay } = state.profile;
  const today = todayKey(state.settings.timezone);
  const lesson = nextUpLesson(state);
  if (minimo === null || !lesson) return null;

  const estudados = minutesStudiedOn(state, today);
  const ativo = hardDay === today;
  const emAndamento = state.timer.runningSince !== null ? state.timer.lessonId : null;

  if (!ativo) {
    if (estudados >= minimo) return null;
    return (
      <button
        type="button"
        onClick={() => saveProfile({ hardDay: today })}
        className="mt-5 flex w-full items-center gap-2.5 rounded-[14px] bg-sage-softer px-4 py-3 text-left text-[13px] font-medium text-green-dark transition-colors hover:bg-sage-soft"
      >
        <Sprout size={16} aria-hidden="true" className="shrink-0" />
        Dia difícil? Faça só {formatMinutes(minimo)}
      </button>
    );
  }

  if (estudados >= minimo) {
    return (
      <div className="mt-6 rounded-[16px] bg-sage-softer p-5">
        <h3 className="flex items-center gap-2 text-[16px] font-medium text-green-dark">
          <Check size={17} aria-hidden="true" /> Mínimo cumprido
        </h3>
        <p className="mt-2 text-[13.5px] leading-relaxed text-green-dark">
          Você estudou {formatMinutes(estudados)} hoje, e o dia já conta na sua sequência. Pode
          parar por aqui.
        </p>
        <Button
          size="sm"
          className="mt-4"
          onClick={() => saveProfile({ hardDay: null })}
        >
          Ver o plano completo
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-6 rounded-[16px] bg-sage-softer p-5">
      <h3 className="text-[16px] font-medium text-green-dark">
        Hoje, {formatMinutes(minimo)} bastam
      </h3>
      <p className="mt-2 text-[13.5px] leading-relaxed text-green-dark">
        <span className="font-medium">{lesson.title}.</span> Não precisa terminar a atividade:
        estudar esse tempo já conta o dia na sua sequência.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {emAndamento ? (
          <Button variant="primary" size="sm" onClick={() => navigate(`/study/${emAndamento}`)}>
            Voltar ao estudo
          </Button>
        ) : (
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              startShortSession(lesson.id, minimo);
              navigate(`/study/${lesson.id}`);
            }}
          >
            <Play size={14} aria-hidden="true" /> Começar {formatMinutes(minimo)}
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={() => saveProfile({ hardDay: null })}>
          Ver o plano completo
        </Button>
      </div>
    </div>
  );
}

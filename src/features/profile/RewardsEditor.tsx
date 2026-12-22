import { useState } from 'react';
import { Check, Gift, Trash2 } from 'lucide-react';

import { useStore } from '@/app/store';
import { Button, Field, IconButton, inputClass, useToast } from '@/components/ui';
import { rewardsOf, rewardUnits } from '@/domain/profile';
import type { UserState } from '@/domain/types';

export default function RewardsEditor({ roadmapId }: { roadmapId: string }) {
  const state = useStore((s) => s) as unknown as UserState;
  const saveReward = useStore((s) => s.saveReward);
  const toast = useToast();
  const [escolhido, setEscolhido] = useState('');
  const [texto, setTexto] = useState('');

  const recompensas = rewardsOf(state, roadmapId);
  // Módulo já fechado não entra: a recompensa chegaria no mesmo segundo.
  const livres = rewardUnits(state, roadmapId).filter(
    (u) => u.done < u.total && !state.profile.rewards[u.id],
  );
  const modulo = livres.find((u) => u.id === escolhido) ?? livres[0];

  return (
    <section>
      <h4 className="text-[14px] font-medium text-ink">Recompensas</h4>
      <p className="mt-1 text-[12.5px] text-muted">
        Prometa algo a você mesma por módulo. O app mostra quanto falta e avisa quando chegar.
      </p>

      {recompensas.length ? (
        <ul className="mt-3 flex flex-col gap-2">
          {recompensas.map((r) => (
            <li
              key={r.id}
              className="flex items-center gap-3 rounded-[12px] bg-pink-softer px-3.5 py-2.5"
            >
              {r.reached ? (
                <Check size={15} aria-hidden="true" className="shrink-0 text-green-dark" />
              ) : (
                <Gift size={15} aria-hidden="true" className="shrink-0 text-pink" />
              )}
              <div className="min-w-0 flex-1">
                <p className="break-words text-[13.5px] font-medium text-ink">{r.text}</p>
                <p className="text-[12px] text-muted">
                  {r.title} · {r.reached ? 'alcançada' : `${r.done} de ${r.total} atividades`}
                </p>
              </div>
              <IconButton
                label={`Remover recompensa ${r.text}`}
                size={32}
                onClick={() => {
                  saveReward(r.id, '');
                  toast('Recompensa removida.', () => saveReward(r.id, r.text));
                }}
              >
                <Trash2 size={14} aria-hidden="true" />
              </IconButton>
            </li>
          ))}
        </ul>
      ) : null}

      {modulo ? (
        <form
          className="mt-3 grid grid-cols-1 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            if (!texto.trim()) return;
            saveReward(modulo.id, texto);
            setTexto('');
            setEscolhido('');
            toast('Recompensa guardada.');
          }}
        >
          <Field label="Quando eu terminar">
            {(p) => (
              <select
                {...p}
                className={inputClass}
                value={modulo.id}
                onChange={(e) => setEscolhido(e.target.value)}
              >
                {livres.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.title}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Eu vou">
            {(p) => (
              <input
                {...p}
                className={inputClass}
                value={texto}
                maxLength={120}
                placeholder="jantar naquele lugar"
                onChange={(e) => setTexto(e.target.value)}
              />
            )}
          </Field>
          <Button type="submit" disabled={!texto.trim()}>
            Adicionar
          </Button>
        </form>
      ) : null}
    </section>
  );
}

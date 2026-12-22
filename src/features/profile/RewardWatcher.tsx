/**
 * Avisa, em qualquer tela, que um módulo com recompensa acabou de fechar.
 *
 * Observa o estado em vez de se prender ao botão de concluir, porque dá para
 * concluir atividade em várias telas. Reabrir uma aula rearma o aviso.
 */

import { useEffect, type CSSProperties } from 'react';
import { Gift } from 'lucide-react';

import { useStore } from '@/app/store';
import { Button, Modal } from '@/components/ui';
import { activeRoadmaps } from '@/domain/metrics';
import { rewardsOf } from '@/domain/profile';
import type { UserState } from '@/domain/types';

const PAPEIS = Array.from({ length: 28 }, (_, i) => {
  const angulo = (i / 28) * Math.PI * 2;
  const alcance = 170 + ((i * 67) % 130);
  return {
    '--x': `${Math.round(Math.cos(angulo) * alcance * 1.25)}px`,
    '--y': `${Math.round(Math.sin(angulo) * alcance - 90)}px`,
    '--giro': `${((i * 83) % 540) - 270}deg`,
    background: ['var(--color-pink)', 'var(--color-sage)', 'var(--color-green-dark)', 'var(--color-pink-accent)'][i % 4],
  } as CSSProperties;
});

/** Papel picado, uma vez só. Fica fora do modal, que recortaria os pedaços. */
function Confete() {
  return (
    <div aria-hidden="true" className="confetti pointer-events-none fixed inset-0 z-[55] overflow-hidden">
      {PAPEIS.map((style, i) => (
        <span key={i} style={style} />
      ))}
    </div>
  );
}

export default function RewardWatcher() {
  const state = useStore((s) => s) as unknown as UserState;
  const setRewardSeen = useStore((s) => s.setRewardSeen);

  const { rewards } = state.profile;
  const semRecompensa = state.settings.demoMode || Object.keys(rewards).length === 0;
  const todas = semRecompensa ? [] : activeRoadmaps(state).flatMap((r) => rewardsOf(state, r.id));

  const ganha = todas.find((r) => r.reached && !rewards[r.id]?.seenAt);
  const reaberta = todas.find((r) => !r.reached && rewards[r.id]?.seenAt)?.id;

  useEffect(() => {
    if (reaberta) setRewardSeen(reaberta, false);
  }, [reaberta, setRewardSeen]);

  if (!ganha) return null;
  const fechar = () => setRewardSeen(ganha.id, true);

  return (
    <>
    <Confete key={ganha.id} />
    <Modal
      open
      onClose={fechar}
      title="Você chegou lá!"
      description={`${ganha.title}: ${ganha.total} de ${ganha.total} atividades concluídas.`}
      width={440}
      footer={
        <Button variant="primary" onClick={fechar}>
          Vou aproveitar
        </Button>
      }
    >
      <div className="flex items-start gap-3 rounded-[16px] bg-pink-softer p-5">
        <Gift size={20} aria-hidden="true" className="icon-pop mt-0.5 shrink-0 text-pink" />
        <div className="min-w-0">
          <p className="text-[13px] text-muted">A recompensa que você se prometeu:</p>
          <p className="mt-1 break-words text-[17px] font-medium text-ink">{ganha.text}</p>
        </div>
      </div>
    </Modal>
    </>
  );
}

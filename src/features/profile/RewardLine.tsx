import { Gift } from 'lucide-react';
import type { RewardStatus } from '@/domain/profile';

/** "Faltam 3 atividades para: jantar fora", nos cards de trilha. */
export default function RewardLine({ reward }: { reward: RewardStatus | undefined }) {
  if (!reward) return null;
  const faltam = reward.total - reward.done;
  return (
    <p className="mt-4 flex items-start gap-2 text-[13px] leading-relaxed text-ink">
      <Gift size={14} aria-hidden="true" className="mt-[3px] shrink-0 text-pink" />
      <span className="min-w-0 break-words">
        {faltam === 1 ? 'Falta 1 atividade' : `Faltam ${faltam} atividades`} para:{' '}
        <span className="font-medium">{reward.text}</span>
      </span>
    </p>
  );
}

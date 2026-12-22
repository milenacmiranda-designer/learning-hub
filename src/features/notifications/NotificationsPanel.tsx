import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, CalendarClock, GraduationCap, RefreshCw } from 'lucide-react';
import type { Reminder } from './useReminders';
import { IconChip } from '@/components/ui';

const ICONS = {
  overdue: <AlertCircle size={16} strokeWidth={1.9} aria-hidden="true" />,
  review: <RefreshCw size={16} strokeWidth={1.9} aria-hidden="true" />,
  today: <CalendarClock size={16} strokeWidth={1.9} aria-hidden="true" />,
  assessment: <GraduationCap size={16} strokeWidth={1.9} aria-hidden="true" />,
};

export default function NotificationsPanel({
  reminders,
  onClose,
}: {
  reminders: Reminder[];
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="pop-in absolute right-0 top-[54px] z-40 w-[320px] overflow-hidden rounded-[18px] border border-border-soft bg-white shadow-[var(--shadow-raised)]"
    >
      <div className="border-b border-border-soft px-4 py-3">
        <h2 className="text-[14px] font-medium text-ink">Lembretes</h2>
        <p className="mt-0.5 text-[11px] text-muted">
          Avisos locais deste aplicativo, sem notificações externas.
        </p>
      </div>

      {reminders.length === 0 ? (
        <p className="px-4 py-6 text-center text-[13px] text-muted">
          Nada pendente por aqui agora.
        </p>
      ) : (
        <ul className="max-h-[320px] overflow-y-auto">
          {reminders.map((r) => (
            <li key={r.id} className="border-b border-border-soft last:border-0">
              <button
                type="button"
                onClick={() => {
                  if (r.to) navigate(r.to);
                  onClose();
                }}
                className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-pink-softer"
              >
                <IconChip tone={r.kind === 'overdue' ? 'pink' : 'sage'} size={30}>
                  {ICONS[r.kind]}
                </IconChip>
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium text-ink">{r.title}</span>
                  <span className="mt-0.5 block text-[12px] leading-relaxed text-muted">
                    {r.detail}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

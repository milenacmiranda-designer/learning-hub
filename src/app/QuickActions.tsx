/**
 * Menu rápido: o "+" do cabeçalho abre quatro ações e desfoca o resto da tela.
 *
 * Fica sempre montado e só troca de estado, para abrir e fechar por transição e
 * poder voltar no meio do caminho. Quem posiciona os cartões é o grupo de botões
 * do cabeçalho (`relative`); o "+" fica acima do véu e vira o "x" que fecha.
 */

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Clock, NotebookPen, Play, Plus, Route } from 'lucide-react';
import { useStore } from '@/app/store';
import { cx, Modal } from '@/components/ui';
import { todayKey } from '@/domain/dates';
import ManualSessionForm from '@/features/calendar/ManualSessionForm';
import AddRoadmapDialog from '@/features/roadmaps/AddRoadmapDialog';
import { useStartStudy } from '@/features/study/useStartStudy';

export default function QuickActions({ buttonClass }: { buttonClass: string }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const timezone = useStore((s) => s.settings.timezone);
  const startStudy = useStartStudy();
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<'session' | 'roadmap' | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  const actions = [
    { label: 'Iniciar estudo', icon: Play, run: startStudy },
    { label: 'Registrar sessão', icon: Clock, run: () => setDialog('session') },
    {
      label: 'Nova nota',
      icon: NotebookPen,
      run: () => navigate('/notes', { state: { compose: true } }),
    },
    { label: 'Adicionar trilha', icon: Route, run: () => setDialog('roadmap') },
  ];

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus({ preventScroll: true });
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Tab') {
      // Sai do menu a partir do "+", na ordem natural do cabeçalho.
      trigger.current?.focus({ preventScroll: true });
      setOpen(false);
      return;
    }
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=menuitem]')];
    const now = items.indexOf(document.activeElement as HTMLElement);
    const next: Record<string, number> = {
      ArrowRight: now + 1,
      ArrowDown: now + 1,
      ArrowLeft: now - 1,
      ArrowUp: now - 1,
      Home: 0,
      End: items.length - 1,
    };
    const index = next[e.key];
    if (index === undefined) return;
    e.preventDefault();
    items[(index + items.length) % items.length]?.focus({ preventScroll: true });
  };

  return (
    <>
      <div
        aria-hidden="true"
        data-open={open}
        onClick={() => setOpen(false)}
        className="quick-veil fixed inset-0 z-40"
      />
      <button
        ref={trigger}
        type="button"
        aria-label={open ? 'Fechar ações rápidas' : 'Ações rápidas'}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cx(
          buttonClass,
          'relative border transition-[color,background-color,border-color] duration-150',
          open
            ? 'z-50 border-green-deep bg-green-deep text-white'
            : 'border-border bg-white text-ink hover:border-ink/25',
        )}
      >
        <Plus size={20} strokeWidth={1.8} aria-hidden="true" className="quick-plus" data-open={open} />
      </button>
      <div
        ref={menu}
        role="menu"
        aria-label="Ações rápidas"
        data-open={open}
        onKeyDown={onMenuKey}
        className="quick-menu absolute right-0 top-[calc(100%+14px)] z-50 grid w-[calc(100vw-40px)] max-w-[600px] grid-cols-2 gap-3 sm:grid-cols-4"
      >
        {actions.map(({ label, icon: Icon, run }, index) => (
          <button
            key={label}
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => {
              // O foco volta ao "+" antes: é para lá que o diálogo o devolve.
              trigger.current?.focus({ preventScroll: true });
              setOpen(false);
              run();
            }}
            style={{ '--i': index } as CSSProperties}
            className="quick-card flex h-[136px] flex-col items-start justify-between rounded-[20px] p-4 text-left text-[15px] leading-tight font-medium text-ink sm:h-[152px]"
          >
            <span className="quick-icon inline-flex h-9 w-9 items-center justify-center rounded-[12px]">
              <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <span className="max-w-[88px]">{label}</span>
          </button>
        ))}
      </div>

      <Modal
        open={dialog === 'session'}
        onClose={() => setDialog(null)}
        title="Registrar sessão"
        description="Estudo de hoje feito fora do cronômetro. Para outro dia, use o Calendário."
        width={420}
      >
        <ManualSessionForm
          primary
          date={todayKey(timezone)}
          dateLabel="hoje"
          onSaved={() => setDialog(null)}
        />
      </Modal>
      <AddRoadmapDialog open={dialog === 'roadmap'} onClose={() => setDialog(null)} />
    </>
  );
}

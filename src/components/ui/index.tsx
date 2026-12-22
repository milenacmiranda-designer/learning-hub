/**
 * Primitivos de interface.
 *
 * Todos usam os tokens de styles/global.css. Nenhum componente aqui conhece o
 * domínio: recebem texto e números prontos.
 */

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import { Check, MoreHorizontal, X } from 'lucide-react';
import { useSeen } from './motion';

/* --------------------------------------------------------------------------
   Durações de motion
   Mantidas juntas e no topo: são usadas tanto pelo CSS (em styles/global.css)
   quanto pelos timers de JS que desmontam o elemento depois da saída. Os dois
   lados precisam concordar, senão o elemento some antes de terminar de sair.
   -------------------------------------------------------------------------- */

const TOAST_VISIBLE_MS = 5600;
const TOAST_EXIT_MS = 400;
const MODAL_EXIT_MS = 220;

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

/* ========================================================================== */

export function Card({
  children,
  className,
  tone = 'surface',
  as: Tag = 'section',
  ...rest
}: {
  children: ReactNode;
  className?: string;
  tone?: 'surface' | 'sage' | 'pink';
  as?: 'section' | 'div' | 'article';
} & React.HTMLAttributes<HTMLElement>) {
  const tones = {
    surface: 'bg-surface border-border-soft',
    sage: 'bg-sage-softer border-sage-soft',
    pink: 'bg-pink-softer border-pink-soft',
  };
  return (
    <Tag
      className={cx(
        'rounded-[24px] border shadow-[var(--shadow-card)]',
        tones[tone],
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export function CardHeader({
  icon,
  title,
  tone = 'pink',
  action,
  subtitle,
  titleId,
}: {
  icon: ReactNode;
  title: string;
  tone?: 'pink' | 'sage';
  action?: ReactNode;
  subtitle?: ReactNode;
  titleId?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        <IconChip tone={tone} pop>{icon}</IconChip>
        <div className="min-w-0">
          <h2 id={titleId} className="text-[17px] leading-tight font-medium text-ink">
            {title}
          </h2>
          {subtitle ? <div className="mt-1 text-[13px] text-muted">{subtitle}</div> : null}
        </div>
      </div>
      {action}
    </div>
  );
}

export function IconChip({
  children,
  tone = 'pink',
  size = 36,
  pop,
}: {
  children: ReactNode;
  tone?: 'pink' | 'sage' | 'dark' | 'plain';
  size?: number;
  /** Assenta no lugar logo depois do cartão. */
  pop?: boolean;
}) {
  const tones = {
    pink: 'bg-pink-soft text-pink',
    sage: 'bg-sage-soft text-green-dark',
    dark: 'bg-green-deep text-white',
    plain: 'bg-white text-muted border border-border-soft',
  };
  return (
    <span
      aria-hidden="true"
      className={cx('inline-flex shrink-0 items-center justify-center rounded-[12px]', pop && 'icon-pop', tones[tone])}
      style={{ width: size, height: size }}
    >
      {children}
    </span>
  );
}

/* ========================================================================== */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'soft';

export function Button({
  children,
  variant = 'secondary',
  size = 'md',
  className,
  ...rest
}: {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const variants: Record<ButtonVariant, string> = {
    primary:
      'bg-green-deep text-white hover:bg-green-dark disabled:bg-green-deep/40 shadow-[var(--shadow-float)]',
    secondary:
      'bg-white text-ink border border-border hover:border-ink/25 disabled:text-faint shadow-[var(--shadow-float)]',
    soft: 'bg-pink-soft text-pink hover:bg-pink-soft/70 disabled:text-pink/40',
    ghost: 'bg-transparent text-muted hover:text-ink hover:bg-black/[0.04]',
  };
  const sizes = {
    sm: 'h-9 px-3.5 text-[13px] gap-1.5',
    md: 'h-11 px-5 text-[14px] gap-2',
  };
  return (
    <button
      type="button"
      className={cx(
        'inline-flex items-center justify-center rounded-full font-medium',
        'transition-[background-color,border-color,color,transform] duration-150 ease-out',
        'active:scale-[0.97] disabled:cursor-not-allowed disabled:active:scale-100',
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function IconButton({
  label,
  children,
  tone = 'plain',
  size = 36,
  className,
  ...rest
}: {
  label: string;
  children: ReactNode;
  tone?: 'plain' | 'dark' | 'soft';
  size?: number;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const tones = {
    plain: 'bg-white text-ink border border-border hover:border-ink/25',
    dark: 'bg-green-deep text-white hover:bg-green-dark border border-transparent',
    soft: 'bg-pink-soft text-pink hover:bg-pink-soft/70 border border-transparent',
  };
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full',
        'transition-[background-color,border-color,color,transform] duration-150 ease-out',
        'active:scale-[0.94] disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100',
        tones[tone],
        className,
      )}
      style={{ width: size, height: size }}
      {...rest}
    >
      {children}
    </button>
  );
}

/* ========================================================================== */

export function ProgressBar({
  value,
  tone = 'pink',
  className,
  label,
}: {
  value: number;
  tone?: 'pink' | 'sage' | 'dark';
  className?: string;
  label?: string;
}) {
  const tones = { pink: 'bg-pink-accent', sage: 'bg-sage', dark: 'bg-green-dark' };
  const safe = Math.max(0, Math.min(100, value));
  // Enche quando aparece na tela, não quando a página monta: embaixo da dobra
  // ela encheria sem ninguém ver.
  const [ref, seen] = useSeen<HTMLDivElement>();
  return (
    <div
      ref={ref}
      className={cx('h-1.5 w-full overflow-hidden rounded-full bg-black/[0.07]', className)}
      role="progressbar"
      aria-valuenow={safe}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      {/*
        translateX em vez de width: `width` dispara layout + paint a cada
        frame. A barra tem largura total e desliza para dentro do contêiner,
        que a recorta — assim a ponta arredondada não distorce, como
        aconteceria com scaleX.
      */}
      <div
        className={cx(
          'progress-fill h-full w-full rounded-full',
          tones[tone],
        )}
        data-seen={seen}
        style={{ '--to': `${safe - 100}%` } as React.CSSProperties}
      />
    </div>
  );
}

export function Badge({
  children,
  tone = 'pink',
  className,
}: {
  children: ReactNode;
  tone?: 'pink' | 'sage' | 'neutral' | 'warn';
  className?: string;
}) {
  const tones = {
    pink: 'bg-pink-soft text-pink',
    sage: 'bg-sage-soft text-green-dark',
    neutral: 'bg-black/[0.05] text-muted',
    warn: 'bg-[#FDF0DC] text-[#8A5A12]',
  };
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-medium',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ========================================================================== */

export function Checkbox({
  checked,
  onChange,
  label,
  describedBy,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  describedBy?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-describedby={describedBy}
      onClick={() => onChange(!checked)}
      className={cx(
        'check-box relative inline-flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full border',
        'transition-[background-color,border-color,transform] duration-150 ease-out active:scale-[0.92]',
        checked
          ? 'border-green-dark bg-green-dark text-white'
          : 'border-[#CFD6D2] bg-white text-transparent hover:border-green-dark/50',
      )}
    >
      <span className="sr-only">{label}</span>
      {/* O check é desenhado pelo traço; o anel em volta é do .check-box. */}
      <Check
        size={15}
        strokeWidth={2.5}
        aria-hidden="true"
        className="check-mark"
      />
    </button>
  );
}

/* ========================================================================== */

export function EmptyState({
  icon,
  title,
  description,
  action,
  compact,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={cx(
        'flex flex-col items-center justify-center rounded-[16px] border border-dashed border-border text-center',
        compact ? 'gap-2 px-4 py-6' : 'gap-3 px-6 py-10',
      )}
    >
      {icon ? <span className="icon-pop text-faint">{icon}</span> : null}
      <p className="text-[15px] font-medium text-ink">{title}</p>
      {description ? (
        <p className="max-w-[46ch] text-[13px] leading-relaxed text-muted">{description}</p>
      ) : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}

/* ========================================================================== */

export function Menu({ label, items }: { label: string; items: { label: string; onSelect: () => void; disabled?: boolean }[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-faint transition-colors hover:bg-black/[0.04] hover:text-ink"
      >
        <MoreHorizontal size={18} aria-hidden="true" />
      </button>
      {open ? (
        <div
          role="menu"
          className="pop-in absolute right-0 top-9 z-20 min-w-[200px] overflow-hidden rounded-[14px] border border-border-soft bg-white py-1 shadow-[var(--shadow-raised)]"
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className="block w-full px-4 py-2.5 text-left text-[13px] text-ink transition-colors hover:bg-pink-softer disabled:cursor-not-allowed disabled:text-faint"
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* ========================================================================== */

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = 560,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);
  // Mantém o modal montado durante a saída, para ele fechar com a mesma
  // animação com que abriu em vez de sumir de um frame para o outro.
  const [phase, setPhase] = useState<'closed' | 'open' | 'closing'>(open ? 'open' : 'closed');

  useEffect(() => {
    if (open) {
      setPhase('open');
      return;
    }
    let cancelled = false;
    setPhase((current) => (current === 'closed' ? 'closed' : 'closing'));
    const timer = setTimeout(() => {
      if (!cancelled) setPhase('closed');
    }, MODAL_EXIT_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open]);

  // Mesma ideia do toast: nasce no estado inicial e só então assume o final,
  // para haver de onde transicionar. Reseta a cada abertura.
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    if (phase !== 'open') {
      setEntered(false);
      return;
    }
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setEntered(true));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [phase]);

  const surfacePhase = phase === 'open' && entered ? 'in' : 'out';

  // Em ref: quem abre costuma passar uma função nova a cada render, e refazer o
  // efeito por isso tiraria o foco do campo no meio da digitação.
  const close = useRef(onClose);
  close.current = onClose;

  // Depende da fase porque só em 'open' o diálogo existe no DOM para receber foco.
  const shown = open && phase === 'open';
  useEffect(() => {
    if (!shown) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('input, textarea, select, button')?.focus();
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      previous?.focus();
    };
  }, [shown]);

  if (phase === 'closed') return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        data-phase={surfacePhase}
        className="modal-backdrop absolute inset-0 bg-ink/25 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-phase={surfacePhase}
        className={cx(
          'modal-surface scroll-soft relative max-h-[88vh] w-full overflow-y-auto rounded-[24px]',
          'border border-border-soft bg-surface p-6 shadow-[var(--shadow-raised)]',
          // Modal é a exceção que fica centrada: não está ancorado a um gatilho.
          'origin-center',
        )}
        style={{ maxWidth: width }}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-[20px] font-medium text-ink">
              {title}
            </h2>
            {description ? (
              <p className="mt-1 text-[13px] leading-relaxed text-muted">{description}</p>
            ) : null}
          </div>
          <IconButton label="Fechar" onClick={onClose} size={32}>
            <X size={16} aria-hidden="true" />
          </IconButton>
        </div>
        {children}
        {footer ? <div className="mt-6 flex justify-end gap-2">{footer}</div> : null}
      </div>
    </div>
  );
}

/* ========================================================================== */

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: (props: { id: string; 'aria-describedby': string | undefined }) => ReactNode;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-ink">
        {label}
      </label>
      {children({ id, 'aria-describedby': hintId })}
      {hint ? (
        <p id={hintId} className="text-[12px] leading-relaxed text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const inputClass =
  'h-11 w-full rounded-[12px] border border-border bg-white px-3.5 text-[14px] text-ink placeholder:text-faint transition-colors focus:border-pink focus:outline-none';

export const textareaClass =
  'min-h-[110px] w-full resize-y rounded-[12px] border border-border bg-white px-3.5 py-3 text-[14px] leading-relaxed text-ink placeholder:text-faint transition-colors focus:border-pink focus:outline-none';

/* ========================================================================== */

export function Divider({ className }: { className?: string }) {
  return <div className={cx('h-px w-full bg-border-soft', className)} />;
}

/** Avisos curtos e honestos (links não verificados, dados de demonstração). */
export function NoticeBar({
  children,
  tone = 'warn',
  action,
}: {
  children: ReactNode;
  tone?: 'warn' | 'info';
  action?: ReactNode;
}) {
  const tones = {
    warn: 'bg-[#FDF0DC] text-[#7A4F0F] border-[#F2DCB8]',
    info: 'bg-pink-softer text-ink border-pink-soft',
  };
  return (
    <div
      className={cx(
        'flex flex-wrap items-center justify-between gap-3 rounded-[14px] border px-4 py-2.5 text-[13px]',
        tones[tone],
      )}
    >
      <span>{children}</span>
      {action}
    </div>
  );
}

/* --------------------------------------------------------------------------
   Toast simples para confirmar ações (com desfazer).
   -------------------------------------------------------------------------- */

interface Toast {
  id: number;
  message: string;
  undo?: () => void;
  /** 'in' enquanto aparece e fica, 'out' durante a saída. */
  phase: 'in' | 'out';
}


const ToastContext = createContext<(message: string, undo?: () => void) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

/**
 * Dois quadros antes de assumir o estado final: o primeiro garante que o
 * navegador já calculou o estado inicial, senão não há de onde transicionar.
 * É o fallback para @starting-style, que não destravou de forma confiável
 * neste runtime.
 */
function useEnterPhase(): 'out' | 'in' {
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setEntered(true));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, []);
  return entered ? 'in' : 'out';
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  const entering = useEnterPhase();
  const phase = toast.phase === 'out' ? 'out' : entering;

  return (
    <div
      data-phase={phase}
      className={cx(
        'toast-item pointer-events-auto flex items-center gap-4 rounded-full border border-border-soft',
        'bg-white px-5 py-3 text-[13px] text-ink shadow-[var(--shadow-raised)]',
      )}
    >
      <span>{toast.message}</span>
      {toast.undo ? (
        <button
          type="button"
          onClick={() => {
            toast.undo?.();
            onDismiss();
          }}
          className="font-medium text-pink underline underline-offset-2"
        >
          Desfazer
        </button>
      ) : null}
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  /** Marca a saída, deixa a transição correr e só então remove do DOM. */
  const dismiss = (id: number) => {
    setToasts((list) => list.map((t) => (t.id === id ? { ...t, phase: 'out' } : t)));
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), TOAST_EXIT_MS);
  };

  const push = (message: string, undo?: () => void) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, undo, phase: 'in' }]);
    setTimeout(() => dismiss(id), TOAST_VISIBLE_MS);
  };

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div
        className="pointer-events-none fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2"
        role="status"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onDismiss={() => dismiss(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

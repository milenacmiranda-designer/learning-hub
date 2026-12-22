/**
 * Exibição dos prints anexados a uma nota.
 *
 * O descritivo do anexo vem do estado; os bytes vêm do IndexedDB, por isso
 * cada miniatura carrega de forma assíncrona e devolve a URL temporária ao
 * desmontar — object URL que não é revogada segura o blob na memória pelo
 * resto da sessão.
 */

import { useEffect, useState } from 'react';
import { ExternalLink, Trash2, X } from 'lucide-react';

import { Modal, cx } from '@/components/ui';
import { getBlob } from '@/storage/attachments';
import type { NoteAttachment, NoteLink } from '@/domain/types';

function useAttachmentUrl(id: string): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let revoked = false;
    let current: string | null = null;

    getBlob(id)
      .then((blob) => {
        if (!blob || revoked) return;
        current = URL.createObjectURL(blob);
        setUrl(current);
      })
      .catch(() => setUrl(null));

    return () => {
      revoked = true;
      if (current) URL.revokeObjectURL(current);
    };
  }, [id]);

  return url;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AttachmentThumb({
  attachment,
  onOpen,
  onRemove,
}: {
  attachment: NoteAttachment;
  onOpen: () => void;
  onRemove?: () => void;
}) {
  const url = useAttachmentUrl(attachment.id);

  return (
    <div className="group relative">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Ampliar ${attachment.name}`}
        className="block h-20 w-28 overflow-hidden rounded-[12px] border border-black/[0.06] bg-black/[0.03] transition-transform hover:scale-[1.02]"
      >
        {url ? (
          <img src={url} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-[11px] text-faint">
            carregando…
          </span>
        )}
      </button>
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remover ${attachment.name}`}
          className="absolute -right-1.5 -top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-white text-muted shadow-[0_2px_8px_rgba(0,0,0,0.12)] hover:text-pink"
        >
          <X size={12} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

export function AttachmentViewer({
  attachment,
  onClose,
}: {
  attachment: NoteAttachment | null;
  onClose: () => void;
}) {
  const url = useAttachmentUrl(attachment?.id ?? '');

  return (
    <Modal
      open={Boolean(attachment)}
      onClose={onClose}
      title={attachment?.name ?? 'Print'}
      description={
        attachment
          ? `${attachment.width}×${attachment.height} px · ${formatBytes(attachment.bytes)}`
          : undefined
      }
      width={880}
    >
      {url ? (
        <img
          src={url}
          alt={attachment?.name ?? ''}
          className="max-h-[70vh] w-full rounded-[14px] object-contain"
        />
      ) : (
        <p className="py-10 text-center text-[13px] text-muted">Carregando a imagem…</p>
      )}
    </Modal>
  );
}

export function LinkRow({ link, onRemove }: { link: NoteLink; onRemove?: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <a
        href={link.url}
        target="_blank"
        rel="noopener noreferrer"
        className={cx(
          'inline-flex min-w-0 items-center gap-1.5 rounded-full bg-black/[0.04] px-3 py-1.5',
          'text-[12px] font-medium text-muted transition-colors hover:text-ink',
        )}
      >
        <ExternalLink size={12} aria-hidden="true" className="shrink-0" />
        <span className="truncate">{link.label}</span>
      </a>
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remover link ${link.label}`}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-faint hover:bg-black/[0.04] hover:text-pink"
        >
          <Trash2 size={12} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

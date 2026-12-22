/**
 * Link de material, com o estado real da verificação.
 *
 * O que a interface pode afirmar, e nada além disso:
 *  - a página respondeu na data X;
 *  - se é uma página geral de canal/biblioteca ou um conteúdo específico;
 *  - se está inacessível, e por quê.
 *
 * Nunca afirma duração, transcrição ou que existe uma aula no endereço.
 */

import { AlertTriangle, CircleHelp, ExternalLink, Replace, ShieldCheck } from 'lucide-react';
import { Badge, cx } from '@/components/ui';
import type { Resource } from '@/domain/types';

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function formatDate(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('pt-BR');
}

export function VerificationBadge({ resource }: { resource: Resource }) {
  const date = formatDate(resource.verifiedAt);
  const byHand = resource.verifiedBy === 'manual' ? ', à mão' : '';

  if (resource.verification === 'verified') {
    return (
      <Badge tone="sage" className="shrink-0">
        <ShieldCheck size={12} aria-hidden="true" />
        {resource.scope === 'general' ? 'página geral' : 'conteúdo específico'}
        {date ? ` · ${date}${byHand}` : ''}
      </Badge>
    );
  }

  if (resource.verification === 'broken') {
    return (
      <Badge tone="warn" className="shrink-0">
        <AlertTriangle size={12} aria-hidden="true" />
        inacessível{date ? ` · ${date}` : ''}
      </Badge>
    );
  }

  if (resource.verification === 'inconclusive') {
    return (
      <Badge tone="neutral" className="shrink-0">
        <CircleHelp size={12} aria-hidden="true" />
        não foi possível verificar
      </Badge>
    );
  }

  return (
    <Badge tone="neutral" className="shrink-0">
      não verificado
    </Badge>
  );
}

export default function ResourceLink({
  resource,
  showTitle = true,
  className,
}: {
  resource: Resource;
  showTitle?: boolean;
  className?: string;
}) {
  const broken = resource.verification === 'broken';
  // O título real só acrescenta quando difere do rótulo escrito no roadmap.
  const realTitle =
    showTitle &&
    resource.verifiedTitle &&
    resource.verifiedTitle.toLowerCase() !== resource.label.toLowerCase()
      ? resource.verifiedTitle
      : null;

  return (
    <div className={cx('min-w-0', className)}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <a
          href={resource.url}
          target="_blank"
          rel="noreferrer noopener"
          className={cx(
            'inline-flex min-w-0 items-start gap-2 text-[14px] underline underline-offset-2 transition-colors',
            broken ? 'text-muted hover:text-ink' : 'text-green-dark hover:text-pink',
          )}
        >
          <ExternalLink size={13} className="mt-1 shrink-0" aria-hidden="true" />
          <span className="min-w-0">{resource.label}</span>
        </a>
        <VerificationBadge resource={resource} />
        {resource.replaces ? (
          <Badge tone="pink" className="shrink-0">
            <Replace size={12} aria-hidden="true" />
            substituto
          </Badge>
        ) : null}
      </div>

      {realTitle ? (
        <p className="mt-0.5 pl-[21px] text-[12px] text-muted">Página: {realTitle}</p>
      ) : null}

      {resource.replaces ? (
        <p className="mt-0.5 pl-[21px] text-[12px] text-muted">
          No lugar de <span className="break-all">{hostOf(resource.replaces.url)}</span>, que está
          inacessível. {resource.replaces.reason} O roadmap original não foi alterado.
        </p>
      ) : null}

      {resource.verificationNote ? (
        <p className="mt-0.5 pl-[21px] text-[12px] text-muted">{resource.verificationNote}</p>
      ) : null}
    </div>
  );
}

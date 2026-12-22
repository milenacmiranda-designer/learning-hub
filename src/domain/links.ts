/**
 * Validação de URL para links colados pela usuária.
 *
 * O roadmap exige rejeitar endereço perigoso, e a lista de permitidos é curta
 * de propósito: `javascript:` executa script no clique, `data:` consegue
 * servir um HTML que se passa pela própria aplicação, e `file:` aponta para o
 * disco de quem abre. Nada disso é link de material de estudo.
 */

const ALLOWED = ['http:', 'https:'];

/** Devolve a URL normalizada, ou null quando não for segura. */
export function safeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // "figma.com/community" é o que a pessoa cola; sem esquema o URL não parseia.
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }

  if (!ALLOWED.includes(url.protocol)) return null;
  if (!url.hostname.includes('.')) return null;
  return url.toString();
}

/** Rótulo curto para exibir: domínio sem www e, quando houver, o caminho. */
export function labelFor(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    const path = parsed.pathname === '/' ? '' : parsed.pathname;
    return `${host}${path}`.slice(0, 60);
  } catch {
    return url.slice(0, 60);
  }
}

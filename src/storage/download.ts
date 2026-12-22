/**
 * Entrega de arquivos gerados pelo aplicativo: PDF, backup e notas.
 *
 * O artefato roda num iframe do claude.ai que recusa `window.print()`,
 * `window.open()` e `<a download>` em silêncio. Lá o único caminho é a
 * capability `downloads`, declarada no artefato. Fora dele, vale o download
 * comum do navegador.
 */

export type SaveOutcome = 'saved' | 'declined' | 'busy' | 'unavailable';

interface DownloadsApi {
  save(request: { filename: string; data: string | Blob }): Promise<unknown>;
}

declare global {
  interface Window {
    claude?: { use(name: string): Promise<unknown> };
  }
}

/** A resposta nula da plataforma pode levar mais de um minuto. */
const WAIT_MS = 10_000;

let pending: Promise<DownloadsApi | null> | null = null;

function downloadsApi(): Promise<DownloadsApi | null> {
  pending ??= window
    .claude!.use('downloads')
    .then((api) => api as DownloadsApi | null)
    .catch(() => null);
  return pending;
}

/** Chamar ao abrir a tela: o arquivo precisa sair ainda dentro do clique. */
export function prepareDownloads(): void {
  if (window.claude) void downloadsApi();
}

export async function saveFile(filename: string, data: string | Blob): Promise<SaveOutcome> {
  if (window.claude) {
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), WAIT_MS));
    const api = await Promise.race([downloadsApi(), timeout]);
    if (!api) return 'unavailable';
    try {
      await api.save({ filename, data });
      return 'saved';
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      if (code === 'declined') return 'declined';
      if (code === 'rate_limited') return 'busy';
      return 'unavailable';
    }
  }

  // Dentro do artefato sem a API, o clique no link não faria nada: dizer isso
  // é melhor que anunciar um arquivo que não existe.
  if (import.meta.env.VITE_ARTIFACT) return 'unavailable';

  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'saved';
}

export function saveMessage(outcome: SaveOutcome, success: string): string {
  switch (outcome) {
    case 'saved':
      return success;
    case 'declined':
      return 'Download cancelado.';
    case 'busy':
      return 'Já há um download aguardando. Tente de novo em instantes.';
    case 'unavailable':
      return 'Não deu para baixar o arquivo por aqui. Abra o Learning Hub no navegador do computador.';
  }
}

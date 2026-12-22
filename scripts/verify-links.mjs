/**
 * Verificação de links dos roadmaps.
 *
 * Passo separado do importador, de propósito: a importação é determinística e
 * offline; a verificação depende da rede e envelhece. O resultado fica em
 * data/link-verification.json e o importador apenas lê esse arquivo.
 *
 *   node scripts/verify-links.mjs
 *
 * O que este script afirma e o que NÃO afirma:
 *  - afirma que a URL respondeu com sucesso na data da checagem;
 *  - NÃO afirma que existe uma aula específica ali, nem duração, nem
 *    transcrição. Páginas de canal e de biblioteca são marcadas como `general`
 *    justamente para a interface não as apresentar como uma aula.
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'data/link-verification.json');
const TIMEOUT_MS = 20_000;

// UA de navegador: vários sites recusam clientes desconhecidos e isso
// produziria "link quebrado" falso. Nenhum dado pessoal é enviado.
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
};

/**
 * Uma URL é "específica" quando aponta para um conteúdo único (um vídeo, um
 * artigo). Raiz de canal, home de biblioteca e índice de documentação são
 * "gerais": servem de ponto de partida, não de aula.
 */
function scopeOf(rawUrl) {
  const url = new URL(rawUrl);
  if (url.hostname.includes('youtube.com')) {
    if (url.pathname === '/watch' && url.searchParams.get('v')) return 'specific';
    return 'general'; // /@canal, /c/, /user/
  }
  const depth = url.pathname.split('/').filter(Boolean).length;
  return depth >= 3 ? 'specific' : 'general';
}

function titleOf(html) {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!m) return null;
  return m[1]
    .replace(/\s+/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim()
    .slice(0, 160);
}

/** Vídeo do YouTube: o oEmbed responde 404 quando o vídeo não existe mais. */
async function checkYouTubeVideo(rawUrl) {
  const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(rawUrl)}&format=json`;
  try {
    const res = await fetch(endpoint, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.status === 200) {
      const data = await res.json();
      return { available: true, title: data.title ?? null, author: data.author_name ?? null };
    }
    return { available: false, title: null, author: null, oembedStatus: res.status };
  } catch (err) {
    return { available: null, title: null, author: null, error: String(err?.message ?? err) };
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Indícios de proteção contra robôs: o link funciona para uma pessoa. */
function looksLikeBotChallenge(httpStatus, html, title) {
  if ([401, 403, 405, 406, 429].includes(httpStatus)) return true;
  const haystack = `${title ?? ''} ${html.slice(0, 4000)}`.toLowerCase();
  return (
    haystack.includes('human verification') ||
    haystack.includes('verificação humana') ||
    haystack.includes('are you a robot') ||
    haystack.includes('cf-browser-verification') ||
    haystack.includes('just a moment')
  );
}

/**
 * Classificação honesta do resultado:
 *  ok           respondeu com sucesso
 *  blocked      recusou o acesso automatizado — inconclusivo, não é link morto
 *  server-error instabilidade no servidor — inconclusivo
 *  broken       404/410: o endereço não existe mais
 *  unreachable  nem respondeu
 */
function classify(httpStatus, html, title) {
  if (httpStatus >= 200 && httpStatus < 300) return 'ok';
  if (httpStatus === 404 || httpStatus === 410) return 'broken';
  if (looksLikeBotChallenge(httpStatus, html, title)) return 'blocked';
  if (httpStatus >= 500) return 'server-error';
  return 'broken';
}

async function fetchOnce(rawUrl) {
  const response = await fetch(rawUrl, {
    headers: HEADERS,
    redirect: 'follow',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  let html = '';
  try {
    html = (await response.text()).slice(0, 200_000);
  } catch {
    /* corpo ilegível não invalida o status */
  }
  return { response, html };
}

async function check(rawUrl) {
  const scope = scopeOf(rawUrl);
  const base = { url: rawUrl, scope, checkedAt: new Date().toISOString() };

  let attempt;
  try {
    attempt = await fetchOnce(rawUrl);
    // 5xx costuma ser transitório: uma segunda tentativa evita marcar um
    // serviço instável como problema permanente.
    if (attempt.response.status >= 500) {
      await sleep(3000);
      attempt = await fetchOnce(rawUrl);
      base.retried = true;
    }
  } catch (err) {
    try {
      await sleep(3000);
      attempt = await fetchOnce(rawUrl);
      base.retried = true;
    } catch (err2) {
      return {
        ...base,
        status: 'unreachable',
        httpStatus: null,
        error: String(err2?.message ?? err2 ?? err),
      };
    }
  }

  const { response, html } = attempt;
  const title = titleOf(html);

  const result = {
    ...base,
    httpStatus: response.status,
    finalUrl: response.url !== rawUrl ? response.url : undefined,
    title,
    status: classify(response.status, html, title),
  };

  // Vídeo específico do YouTube: 200 na página não garante que o vídeo exista.
  if (scope === 'specific' && new URL(rawUrl).hostname.includes('youtube.com')) {
    const video = await checkYouTubeVideo(rawUrl);
    result.youtube = video;
    if (video.available === true) {
      result.status = 'ok';
      if (video.title) result.title = video.title;
    } else if (video.available === false) {
      result.status = 'broken';
      result.note = 'Vídeo indisponível: o oEmbed do YouTube não reconhece este ID.';
    }
  }

  return result;
}

const seed = JSON.parse(readFileSync(resolve(ROOT, 'src/data/seed.generated.json'), 'utf8'));

const MANUAL_FILE = resolve(ROOT, 'data/link-manual-checks.json');
const manualChecks = existsSync(MANUAL_FILE)
  ? (JSON.parse(readFileSync(MANUAL_FILE, 'utf8')).checks ?? {})
  : {};

const SUBSTITUTIONS_FILE = resolve(ROOT, 'data/link-substitutions.json');
const substitutions = existsSync(SUBSTITUTIONS_FILE)
  ? (JSON.parse(readFileSync(SUBSTITUTIONS_FILE, 'utf8')).substitutions ?? {})
  : {};

// Checa também os endereços originais e os substitutos, mesmo que o seed já
// tenha trocado um pelo outro: assim o relatório continua mostrando por que a
// troca existe, e uma substituição pode ser desfeita com informação na mão.
const urls = [
  ...new Set([
    ...seed.resources.map((r) => r.url),
    ...seed.resources.map((r) => r.replaces?.url).filter(Boolean),
    ...Object.keys(substitutions),
    ...Object.values(substitutions).map((s) => s.replacement),
  ]),
].sort();

console.log(`Verificando ${urls.length} URLs únicas (${seed.resources.length} recursos)...\n`);

const MARK = {
  ok: 'ok',
  blocked: 'BLOQUEADO',
  'server-error': 'INSTÁVEL',
  broken: 'QUEBRADO',
  unreachable: 'SEM RESPOSTA',
};

const results = {};
for (const url of urls) {
  const result = await check(url);

  // Conferência humana tem a última palavra sobre um resultado inconclusivo:
  // um 403 de proteção contra robôs não diz nada sobre o link para a Milena.
  const manual = manualChecks[url];
  if (manual) {
    const automatedFailed = result.status !== 'ok';
    result.manual = manual;
    result.automatedStatus = result.status;
    result.verifiedBy = 'manual';
    result.note = manual.note;
    // O título colhido numa resposta de erro ("502 Bad Gateway") não descreve
    // a página: descartar em vez de exibir algo enganoso.
    if (automatedFailed) result.title = null;
    result.status = manual.outcome === 'accessible' ? 'ok' : 'broken';
  }

  results[url] = result;
  const mark = result.verifiedBy === 'manual' ? `${MARK[result.status]} (à mão)` : MARK[result.status];
  console.log(
    `${mark.padEnd(20)} ${String(result.httpStatus ?? '—').padEnd(4)} ${result.scope.padEnd(8)} ${url}`,
  );
  if (result.title) console.log(`${' '.repeat(14)}${result.title}`);
  if (result.error) console.log(`${' '.repeat(14)}${result.error}`);
  if (result.note) console.log(`${' '.repeat(14)}${result.note}`);
}

mkdirSync(dirname(OUT), { recursive: true });
const previous = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : null;
writeFileSync(
  OUT,
  JSON.stringify(
    {
      checkedAt: new Date().toISOString(),
      previousCheckedAt: previous?.checkedAt ?? null,
      method: 'GET com seguimento de redirecionamento; oEmbed para vídeos do YouTube',
      caveat:
        'Um status 200 confirma que a página respondeu, não que exista uma aula específica, duração ou transcrição naquele endereço.',
      results,
    },
    null,
    2,
  ) + '\n',
);

const count = (status) => Object.values(results).filter((r) => r.status === status).length;
const general = Object.values(results).filter((r) => r.scope === 'general').length;

const values = Object.values(results);
const autoOk = values.filter((r) => r.status === 'ok' && r.verifiedBy !== 'manual').length;
const manualOk = values.filter((r) => r.status === 'ok' && r.verifiedBy === 'manual').length;

console.log(
  [
    '',
    `${autoOk} confirmados automaticamente`,
    `${manualOk} confirmados à mão, depois de checagem automatizada inconclusiva`,
    `${count('blocked')} ainda inconclusivos por bloqueio de acesso automatizado`,
    `${count('server-error')} ainda inconclusivos por instabilidade do servidor`,
    `${count('broken')} inacessíveis`,
    `${count('unreachable')} sem resposta`,
    '',
    `${general} de ${urls.length} são páginas gerais de canal ou biblioteca, não aulas específicas.`,
    '',
    'Resultado em data/link-verification.json',
  ].join('\n'),
);

/**
 * Importador dos roadmaps em Markdown -> seed normalizado.
 *
 * Fonte da verdade pedagógica: roadmaps/english.md e roadmaps/figma.md.
 * Os MDs originais nunca são alterados. O script é idempotente: rodar duas
 * vezes produz o mesmo seed (exceto o carimbo de data).
 *
 *   node scripts/import-roadmaps.mjs
 *
 * Saídas:
 *   src/data/seed.generated.json   seed consumido pela aplicação
 *   docs/relatorio-importacao.md   relatório de contagens e divergências
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const discrepancies = [];

/* --------------------------------------------------------------------------
   Verificação de links
   Produzida por scripts/verify-links.mjs, que depende da rede. O importador
   apenas lê: sem o arquivo, todo recurso fica honestamente como não
   verificado, e a importação continua funcionando offline.
   -------------------------------------------------------------------------- */

const VERIFICATION_FILE = resolve(ROOT, 'data/link-verification.json');
const verification = existsSync(VERIFICATION_FILE)
  ? JSON.parse(readFileSync(VERIFICATION_FILE, 'utf8'))
  : null;

const STATUS_MAP = {
  ok: 'verified',
  broken: 'broken',
  blocked: 'inconclusive',
  'server-error': 'inconclusive',
  unreachable: 'inconclusive',
};

/* --------------------------------------------------------------------------
   Substituições
   Links inacessíveis trocados por um equivalente. Os Markdown originais não
   são tocados: o endereço de origem viaja junto no recurso, em `replaces`.
   -------------------------------------------------------------------------- */

const SUBSTITUTIONS_FILE = resolve(ROOT, 'data/link-substitutions.json');
const substitutions = existsSync(SUBSTITUTIONS_FILE)
  ? (JSON.parse(readFileSync(SUBSTITUTIONS_FILE, 'utf8')).substitutions ?? {})
  : {};

const substitutionsUsed = new Set();

/** Acrescenta o que se sabe sobre a URL, sem afirmar nada além disso. */
function describeUrl(url) {
  const entry = verification?.results?.[url];
  if (!entry) {
    return {
      verification: 'unverified',
      verifiedAt: null,
      verifiedBy: null,
      scope: 'general',
      verifiedTitle: null,
      verificationNote: null,
      httpStatus: null,
    };
  }
  return {
    verification: STATUS_MAP[entry.status] ?? 'unverified',
    verifiedAt: entry.checkedAt ?? verification.checkedAt ?? null,
    verifiedBy: entry.verifiedBy === 'manual' ? 'manual' : 'auto',
    scope: entry.scope === 'specific' ? 'specific' : 'general',
    verifiedTitle: entry.title ?? null,
    verificationNote: entry.note ?? null,
    httpStatus: entry.httpStatus ?? null,
  };
}

/**
 * Resolve o endereço final de um recurso: aplica a substituição quando existe
 * e devolve a verificação do endereço que realmente será usado.
 */
function resolveResource(originalUrl) {
  const substitution = substitutions[originalUrl];
  if (!substitution?.replacement) {
    return { url: originalUrl, replaces: null, ...describeUrl(originalUrl) };
  }

  substitutionsUsed.add(originalUrl);
  const original = describeUrl(originalUrl);

  return {
    url: substitution.replacement,
    ...describeUrl(substitution.replacement),
    replaces: {
      url: originalUrl,
      reason: substitution.reason ?? null,
      rationale: substitution.rationale ?? null,
      substitutedAt: substitution.substitutedAt ?? null,
      originalVerification: original.verification,
    },
  };
}

function note(scope, message) {
  discrepancies.push({ scope, message });
}

const pad2 = (n) => String(n).padStart(2, '0');
const clean = (s) => s.replace(/\s+/g, ' ').trim();

/** Remove ênfase markdown mantendo o texto. */
function plain(s) {
  return clean(
    s
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/\*(.+?)\*/g, '$1')
      .replace(/`(.+?)`/g, '$1'),
  );
}

/** Extrai o valor de uma linha `**Rótulo:** valor`. */
function labelValue(block, label) {
  const re = new RegExp(`^\\*\\*${label}:\\*\\*\\s*(.+)$`, 'm');
  const m = block.match(re);
  return m ? plain(m[1]) : null;
}

/**
 * Lê a primeira tabela markdown que aparece a partir de `afterLabel`.
 * Só devolve as linhas de dados: o cabeçalho é identificado pela linha
 * separadora (`|---|---|`), não pela posição, para não perder a primeira
 * linha útil quando o próprio marcador de busca é um `|`.
 */
function tableAfter(block, afterLabel) {
  const idx = block.indexOf(afterLabel);
  if (idx === -1) return [];
  const lineStart = block.lastIndexOf('\n', idx) + 1;
  const lines = block.slice(lineStart).split('\n');
  const rows = [];
  let started = false;
  let seenSeparator = false;
  for (const line of lines) {
    const t = line.trim();
    if (!t.startsWith('|')) {
      if (started) break;
      continue;
    }
    started = true;
    if (/^\|[\s:|-]+\|$/.test(t)) {
      seenSeparator = true;
      rows.length = 0; // tudo antes do separador era cabeçalho
      continue;
    }
    if (!seenSeparator) continue;
    rows.push(t.slice(1, -1).split('|').map((c) => plain(c)));
  }
  return rows;
}

/** Lê a lista de bullets imediatamente após um rótulo. */
function listAfter(block, afterLabel) {
  const idx = block.indexOf(afterLabel);
  if (idx === -1) return [];
  const lines = block.slice(idx + afterLabel.length).split('\n');
  const items = [];
  let started = false;
  for (const line of lines) {
    const t = line.trim();
    if (/^[-*] /.test(t)) {
      started = true;
      items.push(t.replace(/^[-*] /, ''));
      continue;
    }
    if (started && t !== '') break;
  }
  return items;
}

function parseLink(raw) {
  const md = raw.match(/^\[(.+?)\]\((.+?)\)$/);
  if (md) return { label: plain(md[1]), url: md[2].trim() };
  const bold = raw.match(/^\*\*(.+?):\*\*\s*(https?:\/\/\S+)$/);
  if (bold) return { label: plain(bold[1]), url: bold[2].trim() };
  const bare = raw.match(/(https?:\/\/\S+)/);
  if (bare) return { label: plain(raw.replace(bare[1], '')) || bare[1], url: bare[1] };
  return null;
}

function section(md, heading, nextHeading) {
  const start = md.indexOf(heading);
  if (start === -1) return '';
  const rest = md.slice(start + heading.length);
  const end = nextHeading ? rest.indexOf(nextHeading) : -1;
  return end === -1 ? rest : rest.slice(0, end);
}

/* ==========================================================================
   English
   ========================================================================== */

function importEnglish() {
  const md = readFileSync(resolve(ROOT, 'roadmaps/english.md'), 'utf8');

  const modulesArea = section(md, '## 3. Módulos do roadmap', '## 4. Trilha paralela');
  const moduleChunks = modulesArea.split(/\n### /).slice(1);

  const modules = [];
  const weeks = [];
  const vocabulary = [];
  const lessons = [];

  for (const chunk of moduleChunks) {
    const head = chunk.split('\n')[0];
    const m = head.match(/^Módulo (\d+)\s+—\s+(.+)$/);
    if (!m) {
      note('english', `Cabeçalho de módulo não reconhecido: "${clean(head)}"`);
      continue;
    }
    const order = Number(m[1]);
    const moduleId = `english-module-${pad2(order)}`;
    const summaryLine = chunk.split('\n').slice(1).find((l) => l.trim() !== '') ?? '';
    const rangeMatch = summaryLine.match(/Semanas?\s+(\d+)\s*[–-]\s*(\d+)/);

    const mod = {
      id: moduleId,
      roadmapId: 'english',
      order,
      title: plain(m[2]),
      summary: plain(summaryLine),
      weekRange: rangeMatch ? [Number(rangeMatch[1]), Number(rangeMatch[2])] : null,
      weekIds: [],
      topics: [],
      project: null,
    };
    modules.push(mod);

    const weekChunks = chunk.split(/\n#### /).slice(1);
    for (const wchunk of weekChunks) {
      const whead = wchunk.split('\n')[0];
      const wm = whead.match(/^Semana (\d+)\s+—\s+(.+?)(?:\s+\(([^)]+)\))?$/);
      if (!wm) {
        note('english', `Cabeçalho de semana não reconhecido: "${clean(whead)}"`);
        continue;
      }
      const num = Number(wm[1]);
      const weekId = `english-week-${pad2(num)}`;

      const objective = labelValue(wchunk, 'Objetivo');
      const focus = labelValue(wchunk, 'Foco');
      const grammar = labelValue(wchunk, 'Gramática e consolidação');
      const challenge = labelValue(wchunk, 'Desafio prático de saída');

      const dayRows = tableAfter(wchunk, '**Roteiro diário (5 sessões):**');
      if (dayRows.length !== 5) {
        note('english', `Semana ${pad2(num)}: ${dayRows.length} sessões no roteiro diário (esperado 5).`);
      }

      const sessionIds = dayRows.map((row, i) => {
        const [day, activity, skill] = row;
        const lessonId = `${weekId}-session-${i + 1}`;
        lessons.push({
          id: lessonId,
          roadmapId: 'english',
          moduleId,
          weekId,
          weekNumber: num,
          order: i + 1,
          title: activity,
          day,
          skill,
          estimatedMinutes: 60,
          objective,
          grammar,
          kind: 'session',
        });
        return lessonId;
      });

      const vocabRows = tableAfter(wchunk, '**Vocabulário semanal — 10 itens:**');
      if (vocabRows.length !== 10) {
        note('english', `Semana ${pad2(num)}: ${vocabRows.length} itens de vocabulário base (esperado 10).`);
      }
      vocabRows.forEach((row, i) => {
        const [term, translation, example] = row;
        vocabulary.push({
          id: `english-vocab-w${pad2(num)}-base-${pad2(i + 1)}`,
          roadmapId: 'english',
          weekId,
          weekNumber: num,
          track: 'base',
          term,
          translation,
          example,
          category: 'Core English',
        });
      });

      const resources = listAfter(wchunk, '**Materiais vinculados no dashboard existente:**')
        .map(parseLink)
        .filter(Boolean)
        .map((link, i) => ({
          id: `${weekId}-resource-${pad2(i + 1)}`,
          roadmapId: 'english',
          weekId,
          label: link.label,
          type: 'link',
          origin: 'roadmaps/english.md',
          ...resolveResource(link.url),
        }));

      const checklist = listAfter(wchunk, '**Checklist do dashboard:**').map((item, i) => ({
        id: `${weekId}-check-${pad2(i + 1)}`,
        label: plain(item.replace(/^\[[ x]\]\s*/i, '')),
      }));

      weeks.push({
        id: weekId,
        roadmapId: 'english',
        moduleId,
        number: num,
        title: plain(wm[2]),
        level: wm[3] ? plain(wm[3]) : null,
        objective,
        focus,
        grammar,
        challenge,
        sessionIds,
        checklist,
        resources,
      });

      mod.weekIds.push(weekId);
    }
  }

  // seção 10: vocabulário profissional ampliado
  const extendedArea = section(md, '## 10. Trilha ampliada de vocabulário', null);
  const extChunks = extendedArea.split(/\n### /).slice(1);
  for (const chunk of extChunks) {
    const head = chunk.split('\n')[0];
    const hm = head.match(/^Semana (\d+)\s+—/);
    if (!hm) continue;
    const num = Number(hm[1]);
    const table = tableAfter(chunk, '|');
    if (table.length !== 15) {
      note('english', `Semana ${pad2(num)} (seção 10): ${table.length} expressões (esperado 15).`);
    }
    table.forEach((row, i) => {
      const [term, translation, example] = row;
      vocabulary.push({
        id: `english-vocab-w${pad2(num)}-pro-${pad2(i + 1)}`,
        roadmapId: 'english',
        weekId: `english-week-${pad2(num)}`,
        weekNumber: num,
        track: 'professional',
        term,
        translation,
        example,
        category: 'Product Design & Business',
      });
    });
  }

  const dayStructure = tableAfter(
    section(md, '## 2. Organização do estudo por dia', '## 3.'),
    '|',
  ).map(([day, focus, structure, deliverable]) => ({ day, focus, structure, deliverable }));

  const verbTrack = tableAfter(
    section(md, '## 4. Trilha paralela de verbos e expressões', '## 5.'),
    '|',
  ).map(([type, content, practice]) => ({ type, content, practice }));

  const contexts = section(md, '## 5. Contextos profissionais a praticar', '## 6.')
    .split('\n')
    .filter((l) => /^\d+\.\s/.test(l.trim()))
    .map((l) => {
      const t = plain(l.replace(/^\s*\d+\.\s*/, ''));
      const [title, ...rest] = t.split(':');
      return { title: clean(title), description: clean(rest.join(':')) };
    });

  const assessments = tableAfter(
    section(md, '## 6. Avaliações e critérios de progressão', '## 7.'),
    '|',
  ).map(([milestone, activity, evidence]) => {
    const wm = milestone.match(/Semana (\d+)/);
    return {
      id: `english-assessment-w${pad2(wm ? Number(wm[1]) : 0)}`,
      weekNumber: wm ? Number(wm[1]) : null,
      milestone,
      activity,
      evidence,
    };
  });

  return {
    roadmap: {
      id: 'english',
      slug: 'business-english',
      title: 'Business English',
      subtitle: 'Inglês profissional',
      shortLabel: 'EN',
      accent: 'pink',
      totalWeeks: 16,
      totalModules: modules.length,
      sessionsPerWeek: 5,
      weeklyHours: 5,
      unitLabel: 'semanas',
      description:
        'Revisão estruturada de A1 a C1 para uso profissional: gramática, vocabulário, listening, speaking e writing, em 80 sessões ao longo de 16 semanas.',
      source: 'roadmaps/english.md',
    },
    modules,
    weeks,
    lessons,
    vocabulary,
    dayStructure,
    verbTrack,
    contexts,
    assessments,
  };
}

/* ==========================================================================
   Figma
   ========================================================================== */

function importFigma() {
  const md = readFileSync(resolve(ROOT, 'roadmaps/figma.md'), 'utf8');
  const area = section(md, '## 3. Estrutura do roadmap', '## 4. Links e fontes oficiais');
  const chunks = area.split(/\n### /).slice(1);

  const modules = [];
  const weeks = [];
  const lessons = [];
  const projects = [];
  const seenWeeks = new Set();

  for (const chunk of chunks) {
    const head = chunk.split('\n')[0];
    const m = head.match(/^Módulo (\d+)\s+—\s+(.+)$/);
    if (!m) {
      note('figma', `Cabeçalho de módulo não reconhecido: "${clean(head)}"`);
      continue;
    }
    const order = Number(m[1]);
    const moduleId = `figma-module-${pad2(order)}`;

    const weekLine = chunk.match(/^\*\*Semanas?\s+(.+?)\*\*$/m);
    const weekNumbers = weekLine ? (weekLine[1].match(/\d+/g) ?? []).map(Number) : [];
    if (!weekNumbers.length) {
      note('figma', `Módulo ${pad2(order)}: não foi possível identificar as semanas.`);
    }
    const moduleWeeks =
      weekNumbers.length === 2 && weekNumbers[1] - weekNumbers[0] > 1
        ? Array.from({ length: weekNumbers[1] - weekNumbers[0] + 1 }, (_, i) => weekNumbers[0] + i)
        : weekNumbers;

    const topics = chunk
      .split('\n')
      .filter((l) => /^[-*] /.test(l.trim()))
      .map((l) => plain(l.trim().replace(/^[-*] /, '').replace(/\.$/, '')));

    if (!topics.length) note('figma', `Módulo ${pad2(order)}: nenhum tópico encontrado.`);

    // O módulo 08 descreve o projeto final em prosa, sem o rótulo "Projeto
    // prático". Sem este fallback o projeto de portfólio se perderia.
    let project = labelValue(chunk, 'Projeto prático');
    if (!project) {
      const prose = chunk
        .split('\n')
        .slice(1)
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('-') && !l.startsWith('*') && !l.startsWith('#'))
        .map((l) => plain(l));
      if (prose.length) {
        project = prose.join(' ');
        note(
          'figma',
          `Módulo ${pad2(order)}: projeto descrito em prosa, sem o rótulo "Projeto prático". Importado a partir do texto do módulo.`,
        );
      }
    }

    if (project) {
      projects.push({
        id: `figma-project-${pad2(order)}`,
        roadmapId: 'figma',
        moduleId,
        moduleOrder: order,
        title: project,
        weekNumbers: moduleWeeks,
      });
    }

    // 6h/semana (faixa 5–7h do roadmap) divididas entre os tópicos do módulo
    const budget = moduleWeeks.length * 360;
    const per = topics.length ? Math.max(20, Math.round(budget / topics.length / 5) * 5) : 0;

    const moduleTitle = plain(m[2]);
    topics.forEach((topic, i) => {
      const weekNumber =
        moduleWeeks[Math.floor((i * moduleWeeks.length) / Math.max(1, topics.length))] ?? moduleWeeks[0];
      const lowerTopic = topic.toLowerCase();
      const lowerModule = moduleTitle.toLowerCase();
      const redundant = lowerModule.includes(lowerTopic) || lowerTopic.includes(lowerModule);
      const objective = redundant
        ? `Dominar ${lowerTopic} na prática, com exercício próprio e critério de domínio registrado.`
        : `Dominar ${lowerTopic} no contexto de ${lowerModule}.`;
      lessons.push({
        id: `${moduleId}-topic-${pad2(i + 1)}`,
        roadmapId: 'figma',
        moduleId,
        weekId: `figma-week-${pad2(weekNumber)}`,
        weekNumber,
        order: i + 1,
        title: topic,
        day: null,
        skill: 'Prática',
        estimatedMinutes: per,
        objective,
        grammar: null,
        kind: 'topic',
      });
    });

    for (const wn of moduleWeeks) {
      if (seenWeeks.has(wn)) continue;
      seenWeeks.add(wn);
      weeks.push({
        id: `figma-week-${pad2(wn)}`,
        roadmapId: 'figma',
        moduleId,
        number: wn,
        title: plain(m[2]),
        level: null,
        objective: null,
        focus: null,
        grammar: null,
        challenge: project,
        sessionIds: [],
        checklist: [],
        resources: [],
      });
    }

    modules.push({
      id: moduleId,
      roadmapId: 'figma',
      order,
      title: plain(m[2]),
      summary: weekLine ? plain(weekLine[0]) : '',
      weekRange: moduleWeeks.length ? [moduleWeeks[0], moduleWeeks[moduleWeeks.length - 1]] : null,
      weekIds: moduleWeeks.map((w) => `figma-week-${pad2(w)}`),
      topics,
      project,
    });
  }

  for (const week of weeks) {
    week.sessionIds = lessons.filter((l) => l.weekId === week.id).map((l) => l.id);
  }

  const resources = listAfter(
    section(md, '## 4. Links e fontes oficiais', '### Regras para as fontes'),
    'Utilize estas referências como base:',
  )
    .map(parseLink)
    .filter(Boolean)
    .map((link, i) => ({
      id: `figma-resource-${pad2(i + 1)}`,
      roadmapId: 'figma',
      weekId: null,
      label: link.label,
      type: 'official',
      origin: 'roadmaps/figma.md',
      ...resolveResource(link.url),
    }));

  const sourceRules = section(md, '### Regras para as fontes', '## 5.')
    .split('\n')
    .filter((l) => /^\d+\.\s/.test(l.trim()))
    .map((l) => plain(l.replace(/^\s*\d+\.\s*/, '')));

  return {
    roadmap: {
      id: 'figma',
      slug: 'figma-mastery',
      title: 'Figma Mastery',
      subtitle: 'Design de tecnologia',
      shortLabel: 'F',
      accent: 'sage',
      totalWeeks: 10,
      totalModules: modules.length,
      sessionsPerWeek: null,
      weeklyHours: 6,
      unitLabel: 'módulos',
      description:
        'Trilha intermediária e avançada de Figma atualizada para 2026: Auto Layout, componentes, variables, prototipação, IA, Dev Mode, motion e projeto final.',
      source: 'roadmaps/figma.md',
    },
    modules,
    weeks,
    lessons,
    projects,
    resources,
    sourceRules,
  };
}

/* ==========================================================================
   Execução
   ========================================================================== */

const english = importEnglish();
const figma = importFigma();

const checks = [
  ['english.semanas', english.weeks.length, 16],
  ['english.modulos', english.modules.length, 4],
  ['english.sessoes', english.lessons.length, 80],
  ['english.vocabulario', english.vocabulary.length, 400],
  ['english.vocabulario.base', english.vocabulary.filter((v) => v.track === 'base').length, 160],
  [
    'english.vocabulario.profissional',
    english.vocabulary.filter((v) => v.track === 'professional').length,
    240,
  ],
  ['english.avaliacoes', english.assessments.length, 4],
  ['figma.modulos', figma.modules.length, 8],
  ['figma.semanas', figma.weeks.length, 10],
];

for (const [label, actual, expected] of checks) {
  if (actual !== expected) note('contagem', `${label}: ${actual} (esperado ${expected}).`);
}

for (const originalUrl of substitutionsUsed) {
  const s = substitutions[originalUrl];
  note(
    'substituição',
    `${originalUrl} foi substituído por ${s.replacement}. Motivo: ${s.reason} O Markdown original não foi alterado.`,
  );
}

const allIds = [
  ...english.lessons.map((l) => l.id),
  ...figma.lessons.map((l) => l.id),
  ...english.vocabulary.map((v) => v.id),
];
const dupes = allIds.filter((id, i) => allIds.indexOf(id) !== i);
if (dupes.length) note('ids', `IDs duplicados: ${[...new Set(dupes)].join(', ')}`);

const seed = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  sources: [
    { file: 'roadmaps/english.md', roadmapId: 'english' },
    { file: 'roadmaps/figma.md', roadmapId: 'figma' },
  ],
  roadmaps: [figma.roadmap, english.roadmap],
  modules: [...figma.modules, ...english.modules],
  weeks: [...figma.weeks, ...english.weeks],
  lessons: [...figma.lessons, ...english.lessons],
  vocabulary: english.vocabulary,
  projects: figma.projects,
  resources: [...figma.resources, ...english.weeks.flatMap((w) => w.resources)],
  english: {
    dayStructure: english.dayStructure,
    verbTrack: english.verbTrack,
    contexts: english.contexts,
    assessments: english.assessments,
  },
  figma: { sourceRules: figma.sourceRules },
  report: {
    counts: Object.fromEntries(checks.map(([k, actual, expected]) => [k, { actual, expected }])),
    discrepancies,
    substitutions: [...substitutionsUsed].map((url) => ({
      original: url,
      replacement: substitutions[url].replacement,
      reason: substitutions[url].reason ?? null,
      rationale: substitutions[url].rationale ?? null,
      substitutedAt: substitutions[url].substitutedAt ?? null,
    })),
  },
};

mkdirSync(resolve(ROOT, 'src/data'), { recursive: true });
writeFileSync(resolve(ROOT, 'src/data/seed.generated.json'), JSON.stringify(seed, null, 2) + '\n');

const lines = [
  '# Relatório de importação dos roadmaps',
  '',
  `Gerado por scripts/import-roadmaps.mjs em ${new Date().toISOString()}.`,
  'Os arquivos Markdown originais não são alterados pelo importador.',
  '',
  '## Contagens declaradas nos roadmaps',
  '',
  '| Verificação | Encontrado | Esperado | Situação |',
  '|---|---|---|---|',
  ...checks.map(
    ([label, actual, expected]) =>
      `| ${label} | ${actual} | ${expected} | ${actual === expected ? 'ok' : 'divergente'} |`,
  ),
  '',
  '## Totais importados',
  '',
  `- Trilhas: ${seed.roadmaps.length}`,
  `- Módulos: ${seed.modules.length}`,
  `- Semanas: ${seed.weeks.length}`,
  `- Aulas e sessões: ${seed.lessons.length}`,
  `- Entradas de vocabulário: ${seed.vocabulary.length}`,
  `- Projetos práticos: ${seed.projects.length}`,
  `- Recursos: ${seed.resources.length}`,
  '',
  '## Divergências e observações',
  '',
  discrepancies.length
    ? discrepancies.map((d) => `- **${d.scope}:** ${d.message}`).join('\n')
    : '- Nenhuma divergência encontrada.',
  '',
  '## Substituições de link',
  '',
  ...(seed.report.substitutions.length
    ? [
        'Links inacessíveis trocados por um equivalente. **Os arquivos em',
        '`roadmaps/` não foram alterados**: o endereço original viaja junto em cada',
        'recurso e a interface mostra que aquele material é um substituto. Para',
        'desfazer, remova a entrada de `data/link-substitutions.json` e rode de novo.',
        '',
        ...seed.report.substitutions.flatMap((s) => [
          `- **${s.original}**`,
          `  - substituído por: ${s.replacement}`,
          `  - motivo: ${s.reason}`,
          `  - por que este: ${s.rationale}`,
          `  - em: ${s.substitutedAt}`,
        ]),
      ]
    : ['Nenhuma substituição aplicada.']),
  '',
  '## Links',
  '',
  ...(verification
    ? (() => {
        const byStatus = seed.resources.reduce((acc, r) => {
          acc[r.verification] = (acc[r.verification] ?? 0) + 1;
          return acc;
        }, {});
        const uniqueUrls = [...new Set(seed.resources.map((r) => r.url))];
        const general = uniqueUrls.filter(
          (u) => verification.results?.[u]?.scope !== 'specific',
        ).length;
        return [
          `Verificados em ${verification.checkedAt} por \`scripts/verify-links.mjs\`.`,
          '',
          `Os ${seed.resources.length} recursos apontam para apenas **${uniqueUrls.length} endereços distintos**:`,
          'as semanas de inglês reutilizam os mesmos canais e bibliotecas.',
          '',
          '| Situação | Recursos |',
          '|---|---|',
          ...Object.entries(byStatus).map(([status, count]) => `| ${status} | ${count} |`),
          '',
          `**${general} dos ${uniqueUrls.length} endereços são páginas gerais** de canal ou`,
          'biblioteca, não aulas específicas. Um status 200 confirma que a página',
          'respondeu, não que exista uma aula naquele endereço: a interface não afirma',
          'título de vídeo, duração nem transcrição.',
          '',
          'Casos inconclusivos na checagem automatizada (bloqueio de robô, instabilidade)',
          'foram conferidos à mão em um navegador real e registrados em',
          '`data/link-manual-checks.json`.',
        ];
      })()
    : [
        'Nenhuma verificação disponível: rode `npm run verify:links` para checar os',
        'endereços na rede. Sem esse arquivo, todo recurso fica como não verificado.',
      ]),
  '',
];
writeFileSync(resolve(ROOT, 'docs/relatorio-importacao.md'), lines.join('\n'));

console.log(
  `seed: ${seed.lessons.length} aulas, ${seed.vocabulary.length} vocábulos, ${seed.weeks.length} semanas, ${seed.resources.length} recursos`,
);
if (discrepancies.length) {
  console.log(`divergências (${discrepancies.length}):`);
  for (const d of discrepancies) console.log(`  [${d.scope}] ${d.message}`);
} else {
  console.log('nenhuma divergência');
}

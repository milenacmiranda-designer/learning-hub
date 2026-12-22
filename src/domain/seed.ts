/**
 * Carga e validação do seed gerado por scripts/import-roadmaps.mjs.
 *
 * A validação roda na inicialização: se o importador produzir algo fora do
 * formato, a aplicação falha alto em vez de renderizar dados silenciosamente
 * quebrados.
 */

import { z } from 'zod';
import raw from '@/data/seed.generated.json';
import type { Seed } from './types';

const resourceSchema = z.object({
  id: z.string(),
  roadmapId: z.string(),
  weekId: z.string().nullable(),
  label: z.string(),
  url: z.string().url(),
  type: z.string(),
  verification: z.enum(['unverified', 'verified', 'inconclusive', 'broken']),
  verifiedAt: z.string().nullable(),
  verifiedBy: z.enum(['auto', 'manual']).nullable(),
  scope: z.enum(['general', 'specific']),
  verifiedTitle: z.string().nullable(),
  verificationNote: z.string().nullable(),
  httpStatus: z.number().nullable(),
  origin: z.string(),
  replaces: z
    .object({
      url: z.string().url(),
      reason: z.string().nullable(),
      rationale: z.string().nullable(),
      substitutedAt: z.string().nullable(),
      originalVerification: z.enum(['unverified', 'verified', 'inconclusive', 'broken']),
    })
    .nullable(),
});

const seedSchema = z.object({
  schemaVersion: z.number(),
  generatedAt: z.string(),
  sources: z.array(z.object({ file: z.string(), roadmapId: z.string() })),
  roadmaps: z
    .array(
      z.object({
        id: z.string(),
        slug: z.string(),
        title: z.string(),
        subtitle: z.string(),
        shortLabel: z.string(),
        accent: z.enum(['pink', 'sage', 'navy']),
        totalWeeks: z.number(),
        totalModules: z.number(),
        sessionsPerWeek: z.number().nullable(),
        weeklyHours: z.number(),
        unitLabel: z.string(),
        description: z.string(),
        source: z.string(),
      }),
    )
    .min(1),
  modules: z.array(
    z.object({
      id: z.string(),
      roadmapId: z.string(),
      order: z.number(),
      title: z.string(),
      summary: z.string(),
      weekRange: z.tuple([z.number(), z.number()]).nullable(),
      weekIds: z.array(z.string()),
      topics: z.array(z.string()).optional(),
      project: z.string().nullable().optional(),
    }),
  ),
  weeks: z.array(
    z.object({
      id: z.string(),
      roadmapId: z.string(),
      moduleId: z.string(),
      number: z.number(),
      title: z.string(),
      level: z.string().nullable(),
      objective: z.string().nullable(),
      focus: z.string().nullable(),
      grammar: z.string().nullable(),
      challenge: z.string().nullable(),
      sessionIds: z.array(z.string()),
      checklist: z.array(z.object({ id: z.string(), label: z.string() })),
      resources: z.array(resourceSchema),
    }),
  ),
  lessons: z
    .array(
      z.object({
        id: z.string(),
        roadmapId: z.string(),
        moduleId: z.string(),
        weekId: z.string(),
        weekNumber: z.number(),
        order: z.number(),
        title: z.string(),
        day: z.string().nullable(),
        skill: z.string().nullable(),
        estimatedMinutes: z.number().positive(),
        objective: z.string().nullable(),
        grammar: z.string().nullable(),
        kind: z.enum(['session', 'topic', 'custom']),
      }),
    )
    .min(1),
  vocabulary: z.array(
    z.object({
      id: z.string(),
      roadmapId: z.string(),
      weekId: z.string(),
      weekNumber: z.number(),
      track: z.enum(['base', 'professional']),
      term: z.string(),
      translation: z.string(),
      example: z.string(),
      category: z.string(),
    }),
  ),
  projects: z.array(
    z.object({
      id: z.string(),
      roadmapId: z.string(),
      moduleId: z.string(),
      moduleOrder: z.number(),
      title: z.string(),
      weekNumbers: z.array(z.number()),
    }),
  ),
  resources: z.array(resourceSchema),
  english: z.object({
    dayStructure: z.array(
      z.object({
        day: z.string(),
        focus: z.string(),
        structure: z.string(),
        deliverable: z.string(),
      }),
    ),
    verbTrack: z.array(
      z.object({ type: z.string(), content: z.string(), practice: z.string() }),
    ),
    contexts: z.array(z.object({ title: z.string(), description: z.string() })),
    assessments: z.array(
      z.object({
        id: z.string(),
        weekNumber: z.number().nullable(),
        milestone: z.string(),
        activity: z.string(),
        evidence: z.string(),
      }),
    ),
  }),
  figma: z.object({ sourceRules: z.array(z.string()) }),
  report: z.object({
    counts: z.record(z.object({ actual: z.number(), expected: z.number() })),
    discrepancies: z.array(z.object({ scope: z.string(), message: z.string() })),
    // Sem declarar aqui, o Zod descarta a chave silenciosamente.
    substitutions: z.array(
      z.object({
        original: z.string().url(),
        replacement: z.string().url(),
        reason: z.string().nullable(),
        rationale: z.string().nullable(),
        substitutedAt: z.string().nullable(),
      }),
    ),
  }),
});

const parsed = seedSchema.safeParse(raw);

if (!parsed.success) {
  // Falhar alto: seed inválido significa conteúdo pedagógico corrompido.
  console.error('Seed inválido:', parsed.error.format());
  throw new Error('src/data/seed.generated.json não passou na validação. Rode npm run import:roadmaps.');
}

export const seed = parsed.data as unknown as Seed;

/* --------------------------------------------------------------------------
   Índices prontos: evitam varrer arrays a cada render.
   -------------------------------------------------------------------------- */

export const lessonsById = new Map(seed.lessons.map((l) => [l.id, l]));
export const weeksById = new Map(seed.weeks.map((w) => [w.id, w]));
export const modulesById = new Map(seed.modules.map((m) => [m.id, m]));
export const roadmapsById = new Map(seed.roadmaps.map((r) => [r.id, r]));

export const lessonsByRoadmap = seed.roadmaps.reduce<Record<string, typeof seed.lessons>>(
  (acc, r) => {
    acc[r.id] = seed.lessons.filter((l) => l.roadmapId === r.id);
    return acc;
  },
  {},
);

export const weeksByRoadmap = seed.roadmaps.reduce<Record<string, typeof seed.weeks>>((acc, r) => {
  acc[r.id] = seed.weeks.filter((w) => w.roadmapId === r.id).sort((a, b) => a.number - b.number);
  return acc;
}, {});

export const modulesByRoadmap = seed.roadmaps.reduce<Record<string, typeof seed.modules>>(
  (acc, r) => {
    acc[r.id] = seed.modules.filter((m) => m.roadmapId === r.id).sort((a, b) => a.order - b.order);
    return acc;
  },
  {},
);

/** Ordem canônica de estudo de uma trilha. */
export function orderedLessons(roadmapId: string) {
  return [...(lessonsByRoadmap[roadmapId] ?? [])].sort(
    (a, b) => a.weekNumber - b.weekNumber || a.order - b.order,
  );
}

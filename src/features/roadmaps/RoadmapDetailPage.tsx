/**
 * Detalhe da trilha: timeline de módulos e semanas com objetivos, tópicos,
 * projetos, estimativas, recursos e botão de continuar.
 */

import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ChevronDown, Target } from 'lucide-react';
import { useStore } from '@/app/store';
import ResourceLink from '@/components/ResourceLink';
import { modulesByRoadmap, seed, weeksByRoadmap } from '@/domain/seed';
import { allRoadmaps, lessonsOf, nextPendingLesson, roadmapProgress } from '@/domain/metrics';
import { formatMinutes } from '@/domain/dates';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Divider,
  EmptyState,
  ProgressBar,
  cx,
} from '@/components/ui';
import { Collapse, Strike } from '@/components/ui/motion';
import type { UserState } from '@/domain/types';

export default function RoadmapDetailPage() {
  const { roadmapId = '' } = useParams();
  const state = useStore((s) => s) as unknown as UserState;
  const toggleLesson = useStore((s) => s.toggleLesson);
  const toggleChecklist = useStore((s) => s.toggleChecklist);
  const setProject = useStore((s) => s.setProject);
  const navigate = useNavigate();
  const [openWeek, setOpenWeek] = useState<string | null>(null);

  const roadmap = allRoadmaps(state).find((r) => r.id === roadmapId);
  const progress = useMemo(
    () => (roadmap ? roadmapProgress(state, roadmap.id) : null),
    [state, roadmap],
  );

  if (!roadmap || !progress) {
    return (
      <Card className="p-10">
        <EmptyState
          title="Trilha não encontrada"
          description="Ela pode ter sido removida ou o endereço está incorreto."
          action={
            <Button variant="primary" onClick={() => navigate('/roadmaps')}>
              Ver todas as trilhas
            </Button>
          }
        />
      </Card>
    );
  }

  const lessons = lessonsOf(state, roadmap.id);
  const modules = modulesByRoadmap[roadmap.id] ?? [];
  const weeks = weeksByRoadmap[roadmap.id] ?? [];
  const next = nextPendingLesson(state, roadmap.id);
  const sage = roadmap.accent === 'sage';
  const projects = seed.projects.filter((p) => p.roadmapId === roadmap.id);
  const assessments = roadmap.id === 'english' ? seed.english.assessments : [];

  const customLessons = state.customLessons.filter((l) => l.roadmapId === roadmap.id);

  return (
    <>
      <Link
        to="/roadmaps"
        className="mb-5 inline-flex items-center gap-2 text-[13px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft size={15} aria-hidden="true" /> Todas as trilhas
      </Link>

      <Card tone={sage ? 'sage' : 'pink'} className="mb-6 p-7">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-[62ch]">
            <h1 className="text-[28px] font-medium tracking-[-0.02em] text-ink">{roadmap.title}</h1>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">{roadmap.description}</p>
            <p className="mt-3 text-[12px] text-faint">Conteúdo importado de {roadmap.source}</p>
          </div>
          <div className="min-w-[220px]">
            <div className="tabular text-[34px] font-medium leading-none text-ink">
              {progress.percent}%
            </div>
            <p className="mt-2 text-[13px] text-muted">
              {progress.completedLessons} de {progress.totalLessons} atividades ·{' '}
              {progress.unitsCompleted}/{progress.totalUnits} {progress.unitLabel}
            </p>
            <ProgressBar
              value={progress.percent}
              tone={sage ? 'sage' : 'pink'}
              className="mt-3"
              label={`Progresso de ${roadmap.title}`}
            />
            {next ? (
              <Button
                variant="primary"
                size="sm"
                className="mt-4"
                onClick={() => navigate(`/study/${next.id}`)}
              >
                Continuar: {next.title.slice(0, 28)}
                {next.title.length > 28 ? '…' : ''}
              </Button>
            ) : (
              <Badge tone="sage" className="mt-4">
                <CheckCircle2 size={14} aria-hidden="true" /> Trilha concluída
              </Badge>
            )}
          </div>
        </div>
      </Card>

      {/* Timeline de módulos */}
      <div className="flex flex-col gap-5">
        {modules.map((mod) => {
          const modLessons = lessons.filter((l) => l.moduleId === mod.id);
          const done = modLessons.filter((l) => state.progress[l.id]).length;
          const modWeeks = weeks.filter((w) => w.moduleId === mod.id);
          const project = projects.find((p) => p.moduleId === mod.id);
          const projectRecord = project ? state.projects[project.id] : undefined;

          return (
            <Card key={mod.id} className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className={cx(
                        'inline-flex h-8 w-8 items-center justify-center rounded-[10px] text-[12px] font-semibold',
                        done === modLessons.length && modLessons.length > 0
                          ? 'bg-sage-soft text-green-dark'
                          : 'bg-black/[0.05] text-muted',
                      )}
                    >
                      {String(mod.order).padStart(2, '0')}
                    </span>
                    <h2 className="text-[18px] font-medium text-ink">{mod.title}</h2>
                  </div>
                  {mod.summary ? (
                    <p className="mt-2 text-[13px] leading-relaxed text-muted">{mod.summary}</p>
                  ) : null}
                </div>
                <Badge tone={done === modLessons.length && modLessons.length ? 'sage' : 'neutral'}>
                  {done}/{modLessons.length} atividades
                </Badge>
              </div>

              <div className="mt-5 flex flex-col gap-2">
                {modWeeks.map((week) => {
                  const weekLessons = lessons.filter((l) => l.weekId === week.id);
                  const weekDone = weekLessons.filter((l) => state.progress[l.id]).length;
                  const isOpen = openWeek === week.id;
                  return (
                    <div
                      key={week.id}
                      className="overflow-hidden rounded-[16px] border border-border-soft bg-white/60"
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenWeek(isOpen ? null : week.id)}
                        className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors hover:bg-black/[0.02]"
                      >
                        <span className="min-w-0">
                          <span className="block text-[14px] font-medium text-ink">
                            Semana {String(week.number).padStart(2, '0')} · {week.title}
                            {week.level ? (
                              <span className="ml-2 text-[12px] font-normal text-muted">
                                {week.level}
                              </span>
                            ) : null}
                          </span>
                          {week.objective ? (
                            <span className="mt-0.5 block truncate text-[12px] text-muted">
                              {week.objective}
                            </span>
                          ) : null}
                        </span>
                        <span className="flex shrink-0 items-center gap-3">
                          <span className="tabular text-[12px] text-muted">
                            {weekDone}/{weekLessons.length}
                          </span>
                          <ChevronDown
                            size={16}
                            aria-hidden="true"
                            className={cx('text-faint transition-transform', isOpen && 'rotate-180')}
                          />
                        </span>
                      </button>

                      <Collapse open={isOpen}>
                        <div className="border-t border-border-soft px-4 py-4">
                          {week.grammar ? (
                            <p className="mb-4 text-[13px] leading-relaxed text-muted">
                              <span className="font-medium text-ink">Gramática: </span>
                              {week.grammar}
                            </p>
                          ) : null}

                          <ul className="flex flex-col gap-1">
                            {weekLessons.map((lesson) => {
                              const completed = Boolean(state.progress[lesson.id]);
                              return (
                                <li
                                  key={lesson.id}
                                  className="flex items-center gap-3 rounded-[10px] py-2 transition-colors hover:bg-black/[0.02]"
                                >
                                  <Checkbox
                                    checked={completed}
                                    label={`Marcar ${lesson.title}`}
                                    onChange={() => toggleLesson(lesson.id)}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => navigate(`/study/${lesson.id}`)}
                                    className="min-w-0 flex-1 text-left"
                                  >
                                    <span
                                      className={cx(
                                        'block truncate text-[14px]',
                                        completed ? 'text-muted' : 'text-ink',
                                      )}
                                    >
                                      <Strike done={completed}>{lesson.title}</Strike>
                                    </span>
                                    <span className="block text-[12px] text-muted">
                                      {[lesson.day, lesson.skill].filter(Boolean).join(' · ')}
                                      {lesson.day || lesson.skill ? ' · ' : ''}
                                      {formatMinutes(lesson.estimatedMinutes)}
                                    </span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>

                          {week.checklist.length ? (
                            <>
                              <Divider className="my-4" />
                              <p className="mb-2 text-[13px] font-medium text-ink">
                                Checklist da semana
                              </p>
                              <ul className="flex flex-col gap-1.5">
                                {week.checklist.map((item) => (
                                  <li key={item.id} className="flex items-center gap-3">
                                    <Checkbox
                                      checked={Boolean(state.checklist[item.id])}
                                      label={item.label}
                                      onChange={() => toggleChecklist(item.id)}
                                    />
                                    <span
                                      className={cx(
                                        'text-[13px]',
                                        state.checklist[item.id] ? 'text-muted' : 'text-ink',
                                      )}
                                    >
                                      <Strike done={Boolean(state.checklist[item.id])}>{item.label}</Strike>
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </>
                          ) : null}

                          {week.challenge ? (
                            <p className="mt-4 rounded-[12px] bg-pink-softer px-4 py-3 text-[13px] leading-relaxed text-ink">
                              <Target size={14} className="mr-1.5 inline" aria-hidden="true" />
                              <span className="font-medium">Desafio: </span>
                              {week.challenge}
                            </p>
                          ) : null}

                          {week.resources.length ? (
                            <>
                              <Divider className="my-4" />
                              <p className="mb-2 text-[13px] font-medium text-ink">Materiais</p>
                              <ul className="flex flex-col gap-2.5">
                                {week.resources.map((r) => (
                                  <li key={r.id}>
                                    <ResourceLink resource={r} showTitle={false} />
                                  </li>
                                ))}
                              </ul>
                            </>
                          ) : null}
                        </div>
                      </Collapse>
                    </div>
                  );
                })}
              </div>

              {project ? (
                <div className="mt-5 rounded-[16px] border border-border-soft bg-white/60 p-4">
                  <p className="text-[13px] font-medium text-ink">Projeto prático</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted">{project.title}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {(['todo', 'in-progress', 'done'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        aria-pressed={(projectRecord?.status ?? 'todo') === status}
                        onClick={() => setProject(project.id, { status })}
                        className={cx(
                          'rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-colors',
                          (projectRecord?.status ?? 'todo') === status
                            ? 'bg-green-deep text-white'
                            : 'bg-black/[0.04] text-muted hover:text-ink',
                        )}
                      >
                        {status === 'todo' ? 'A fazer' : status === 'in-progress' ? 'Em andamento' : 'Concluído'}
                      </button>
                    ))}
                    <input
                      className="h-9 min-w-[220px] flex-1 rounded-full border border-border bg-white px-3.5 text-[13px] text-ink placeholder:text-faint focus:border-pink focus:outline-none"
                      placeholder="Link do arquivo Figma ou repositório"
                      aria-label={`Link do projeto ${project.title}`}
                      defaultValue={projectRecord?.link ?? ''}
                      onBlur={(e) => setProject(project.id, { link: e.target.value })}
                    />
                  </div>
                </div>
              ) : null}
            </Card>
          );
        })}

        {customLessons.length ? (
          <Card className="p-6">
            <h2 className="text-[18px] font-medium text-ink">Atividades</h2>
            <ul className="mt-4 flex flex-col gap-1">
              {customLessons.map((lesson) => (
                <li key={lesson.id} className="flex items-center gap-3 py-2">
                  <Checkbox
                    checked={Boolean(state.progress[lesson.id])}
                    label={`Marcar ${lesson.title}`}
                    onChange={() => toggleLesson(lesson.id)}
                  />
                  <button
                    type="button"
                    onClick={() => navigate(`/study/${lesson.id}`)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="block truncate text-[14px] text-ink">{lesson.title}</span>
                    <span className="block text-[12px] text-muted">
                      {formatMinutes(lesson.estimatedMinutes)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        {assessments.length ? (
          <Card className="p-6">
            <h2 className="text-[18px] font-medium text-ink">Avaliações</h2>
            <p className="mt-1 text-[13px] text-muted">
              Marcos internos de estudo. Não constituem certificação CEFR.
            </p>
            <ul className="mt-4 flex flex-col gap-3">
              {assessments.map((a) => (
                <li
                  key={a.id}
                  className="rounded-[14px] border border-border-soft bg-white/60 px-4 py-3"
                >
                  <p className="text-[13px] font-medium text-ink">
                    {a.milestone} · {a.activity}
                  </p>
                  <p className="mt-1 text-[12px] text-muted">Evidência: {a.evidence}</p>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
      </div>
    </>
  );
}

/**
 * Tela de estudo ativo.
 *
 * Reúne objetivo, materiais, checklist da semana, prática, evidência, notas e
 * um timer contextual já vinculado à aula. Concluir leva à próxima atividade.
 */

import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Target, Timer } from 'lucide-react';
import { useStore } from '@/app/store';
import ResourceLink from '@/components/ResourceLink';
import FocusTimeCard from '@/features/timer/FocusTimeCard';
import { weeksById, modulesById, roadmapsById } from '@/domain/seed';
import { findLesson, lessonsOf } from '@/domain/metrics';
import { formatMinutes, todayKey } from '@/domain/dates';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Checkbox,
  Divider,
  EmptyState,
  cx,
  textareaClass,
  useToast,
} from '@/components/ui';
import { Strike } from '@/components/ui/motion';
import type { UserState } from '@/domain/types';

export default function StudyPage() {
  const { lessonId = '' } = useParams();
  const state = useStore((s) => s) as unknown as UserState;
  const toggleLesson = useStore((s) => s.toggleLesson);
  const setEvidence = useStore((s) => s.setLessonEvidence);
  const toggleChecklist = useStore((s) => s.toggleChecklist);
  const attachTimer = useStore((s) => s.attachTimer);
  const addNote = useStore((s) => s.addNote);
  const scheduleLesson = useStore((s) => s.scheduleLesson);
  const timerLessonId = useStore((s) => s.timer.lessonId);
  const navigate = useNavigate();
  const toast = useToast();

  const [noteDraft, setNoteDraft] = useState('');

  const lesson = findLesson(state, lessonId);
  const siblings = useMemo(
    () => (lesson ? lessonsOf(state, lesson.roadmapId) : []),
    [state, lesson],
  );
  // O "por que" da trilha, escrito no perfil — diferente do objetivo da aula,
  // que é o que esta atividade entrega.
  const metaDaTrilha = lesson ? (state.profile.goals[lesson.roadmapId]?.objective ?? '') : '';

  if (!lesson) {
    return (
      <Card className="p-10">
        <EmptyState
          title="Atividade não encontrada"
          description="Ela pode ter sido removida de uma trilha própria."
          action={
            <Button variant="primary" onClick={() => navigate('/roadmaps')}>
              Ver trilhas
            </Button>
          }
        />
      </Card>
    );
  }

  const week = weeksById.get(lesson.weekId);
  const mod = modulesById.get(lesson.moduleId);
  const roadmap =
    roadmapsById.get(lesson.roadmapId) ??
    state.customRoadmaps.find((r) => r.id === lesson.roadmapId);
  const completed = Boolean(state.progress[lesson.id]);
  const record = state.progress[lesson.id];
  const index = siblings.findIndex((l) => l.id === lesson.id);
  const nextLesson = siblings.slice(index + 1).find((l) => !state.progress[l.id]);
  const isTimerLinked = timerLessonId === lesson.id;
  const sage = roadmap?.accent === 'sage';
  const today = todayKey(state.settings.timezone);
  const plannedToday = state.schedule.some((e) => e.lessonId === lesson.id && e.date === today);

  return (
    <>
      <Link
        to={`/roadmaps/${lesson.roadmapId}`}
        className="mb-5 inline-flex items-center gap-2 text-[13px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft size={15} aria-hidden="true" /> {roadmap?.title ?? 'Trilha'}
      </Link>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px] xl:gap-6">
        <div className="flex flex-col gap-5">
          <Card className="p-7">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={sage ? 'sage' : 'pink'}>
                {mod ? `Módulo ${String(mod.order).padStart(2, '0')}` : 'Atividade'}
              </Badge>
              {week ? <Badge tone="neutral">Semana {String(week.number).padStart(2, '0')}</Badge> : null}
              {lesson.skill ? <Badge tone="neutral">{lesson.skill}</Badge> : null}
              <Badge tone="neutral">{formatMinutes(lesson.estimatedMinutes)}</Badge>
              {completed ? (
                <Badge tone="sage">
                  <Check size={13} aria-hidden="true" /> Concluída
                </Badge>
              ) : null}
            </div>

            <h1 className="mt-4 text-[28px] font-medium leading-tight tracking-[-0.02em] text-ink">
              {lesson.title}
            </h1>

            {lesson.objective ? (
              <p className="mt-3 max-w-[70ch] text-[15px] leading-relaxed text-muted">
                {lesson.objective}
              </p>
            ) : null}

            {metaDaTrilha ? (
              <p className="mt-4 flex items-start gap-2.5 rounded-[12px] bg-sage-soft/60 px-3.5 py-2.5 text-[13px] leading-relaxed text-green-dark">
                <Target size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
                <span>
                  <span className="font-medium">Por que você começou:</span> {metaDaTrilha}
                </span>
              </p>
            ) : null}

            {lesson.grammar ? (
              <div className="mt-5 rounded-[14px] bg-pink-softer px-4 py-3.5">
                <p className="text-[13px] font-medium text-ink">Gramática e consolidação</p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">{lesson.grammar}</p>
              </div>
            ) : null}

            {week?.challenge ? (
              <div className="mt-3 rounded-[14px] bg-sage-softer px-4 py-3.5">
                <p className="text-[13px] font-medium text-ink">Desafio prático da semana</p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">{week.challenge}</p>
              </div>
            ) : null}

            <Divider className="my-6" />

            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant={completed ? 'secondary' : 'primary'}
                onClick={() => {
                  toggleLesson(lesson.id);
                  toast(
                    completed ? 'Atividade reaberta.' : 'Atividade concluída.',
                    () => toggleLesson(lesson.id),
                  );
                }}
              >
                {completed ? 'Marcar como pendente' : 'Concluir atividade'}
              </Button>
              {nextLesson ? (
                <Button variant="secondary" onClick={() => navigate(`/study/${nextLesson.id}`)}>
                  Próxima atividade <ArrowRight size={15} aria-hidden="true" />
                </Button>
              ) : null}
              {!plannedToday && !completed ? (
                <Button
                  variant="ghost"
                  onClick={() => {
                    scheduleLesson(lesson.id, today);
                    toast('Adicionada ao plano de hoje.');
                  }}
                >
                  Adicionar ao plano de hoje
                </Button>
              ) : null}
            </div>
          </Card>

          {/* Evidência */}
          <Card className="p-6">
            <h2 className="text-[16px] font-medium text-ink">Evidência e entrega</h2>
            <p className="mt-1 text-[13px] text-muted">
              Registre o que você produziu. É isso que distingue "assisti" de "domino".
            </p>
            <textarea
              className={cx(textareaClass, 'mt-4')}
              placeholder="Link do arquivo, frase produzida, resumo do que você fez…"
              defaultValue={record?.evidence ?? ''}
              aria-label="Evidência da atividade"
              onBlur={(e) => {
                if (!completed) return;
                setEvidence(lesson.id, e.target.value);
              }}
            />
            {!completed ? (
              <p className="mt-2 text-[12px] text-faint">
                A evidência é salva depois que a atividade é marcada como concluída.
              </p>
            ) : null}
          </Card>

          {/* Checklist da semana */}
          {week && week.checklist.length ? (
            <Card className="p-6">
              <h2 className="text-[16px] font-medium text-ink">Checklist da semana</h2>
              <ul className="mt-4 flex flex-col gap-2">
                {week.checklist.map((item) => (
                  <li key={item.id} className="flex items-center gap-3">
                    <Checkbox
                      checked={Boolean(state.checklist[item.id])}
                      label={item.label}
                      onChange={() => toggleChecklist(item.id)}
                    />
                    <span
                      className={cx(
                        'text-[14px]',
                        state.checklist[item.id] ? 'text-muted' : 'text-ink',
                      )}
                    >
                      <Strike done={Boolean(state.checklist[item.id])}>{item.label}</Strike>
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {/* Materiais */}
          {week && week.resources.length ? (
            <Card className="p-6">
              <h2 className="text-[16px] font-medium text-ink">Materiais</h2>
              <p className="mt-1 text-[12px] text-muted">
                Links do roadmap com o estado da última verificação. A maioria aponta para canais e
                bibliotecas, não para uma aula específica.
              </p>
              <ul className="mt-4 flex flex-col gap-3">
                {week.resources.map((r) => (
                  <li key={r.id}>
                    <ResourceLink resource={r} />
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>

        {/* Coluna lateral: timer e nota rápida */}
        <div className="flex flex-col gap-5 xl:sticky xl:top-6">
          {isTimerLinked ? (
            <FocusTimeCard />
          ) : (
            <Card className="p-6" aria-labelledby="focus-time-title">
              <CardHeader
                titleId="focus-time-title"
                icon={<Timer size={19} strokeWidth={2} aria-hidden="true" />}
                title="Focus Time"
              />
              <p className="mt-4 text-[13px] leading-relaxed text-muted">
                Vincule o cronômetro a esta atividade para que o tempo entre no histórico dela.
              </p>
              <Button
                variant="primary"
                className="mt-4 w-full"
                onClick={() => {
                  attachTimer(lesson.id);
                  toast('Timer vinculado a esta atividade.');
                }}
              >
                Vincular timer
              </Button>
            </Card>
          )}

          <Card className="p-6">
            <h2 className="text-[16px] font-medium text-ink">Nota rápida</h2>
            <textarea
              className={cx(textareaClass, 'mt-3 min-h-[120px]')}
              placeholder="Dúvidas, erros, próximos passos…"
              aria-label="Nota rápida sobre esta atividade"
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
            />
            <Button
              variant="secondary"
              className="mt-3 w-full"
              disabled={!noteDraft.trim()}
              onClick={() => {
                addNote({
                  title: lesson.title,
                  body: noteDraft.trim(),
                  roadmapId: lesson.roadmapId,
                  lessonId: lesson.id,
                  tags: [],
                });
                setNoteDraft('');
                toast('Nota salva.');
              }}
            >
              Salvar nota
            </Button>
          </Card>
        </div>
      </div>
    </>
  );
}

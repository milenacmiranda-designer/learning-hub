/**
 * Criação de trilha própria.
 *
 * Validação antes de salvar: nome obrigatório, ao menos uma atividade com
 * título e duração > 0. As trilhas criadas aqui convivem com as importadas e
 * entram nas mesmas métricas.
 */

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, Field, Modal, cx, inputClass, textareaClass, useToast } from '@/components/ui';
import { useStore } from '@/app/store';
import { todayKey } from '@/domain/dates';
import type { Accent } from '@/domain/types';

interface Activity {
  title: string;
  minutes: number;
}

const ACCENTS: { value: Accent; label: string; swatch: string }[] = [
  { value: 'pink', label: 'Rosa', swatch: 'bg-pink-accent' },
  { value: 'sage', label: 'Sálvia', swatch: 'bg-sage' },
  { value: 'navy', label: 'Marinho', swatch: 'bg-navy' },
];

export default function AddRoadmapDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const addRoadmap = useStore((s) => s.addRoadmap);
  const timezone = useStore((s) => s.settings.timezone);
  const navigate = useNavigate();
  const toast = useToast();

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [accent, setAccent] = useState<Accent>('navy');
  const [startDate, setStartDate] = useState(todayKey(timezone));
  const [activities, setActivities] = useState<Activity[]>([{ title: '', minutes: 30 }]);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setTitle('');
    setSubtitle('');
    setDescription('');
    setAccent('navy');
    setActivities([{ title: '', minutes: 30 }]);
    setError(null);
  }

  function submit() {
    const named = activities.filter((a) => a.title.trim() !== '');
    if (!title.trim()) {
      setError('Dê um nome para a trilha.');
      return;
    }
    if (!named.length) {
      setError('Adicione pelo menos uma atividade com título.');
      return;
    }
    if (named.some((a) => !Number.isFinite(a.minutes) || a.minutes <= 0)) {
      setError('Cada atividade precisa de uma duração maior que zero.');
      return;
    }

    const id = addRoadmap({
      title: title.trim(),
      subtitle: subtitle.trim() || 'Trilha própria',
      description: description.trim(),
      accent,
      activities: named.map((a) => ({ title: a.title.trim(), minutes: a.minutes })),
      startDate,
    });

    toast(`Trilha "${title.trim()}" criada.`);
    reset();
    onClose();
    navigate(`/roadmaps/${id}`);
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title="Adicionar trilha"
      description="Crie uma trilha própria com suas atividades. Ela entra nas mesmas métricas das trilhas importadas."
      width={620}
      footer={
        <>
          <Button
            variant="ghost"
            onClick={() => {
              reset();
              onClose();
            }}
          >
            Cancelar
          </Button>
          <Button variant="primary" onClick={submit}>
            Criar trilha
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Nome da trilha">
          {(p) => (
            <input
              {...p}
              className={inputClass}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Design Systems avançado"
            />
          )}
        </Field>

        <Field label="Subtítulo">
          {(p) => (
            <input
              {...p}
              className={inputClass}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Estudo próprio"
            />
          )}
        </Field>

        <Field label="Descrição">
          {(p) => (
            <textarea
              {...p}
              className={textareaClass}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="O que você quer dominar nessa trilha."
            />
          )}
        </Field>

        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-ink">Cor</span>
          <div className="flex gap-2">
            {ACCENTS.map((a) => (
              <button
                key={a.value}
                type="button"
                aria-pressed={accent === a.value}
                onClick={() => setAccent(a.value)}
                className={cx(
                  'inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[13px] transition-colors',
                  accent === a.value
                    ? 'border-ink/30 bg-white text-ink'
                    : 'border-border bg-white/60 text-muted hover:text-ink',
                )}
              >
                <span aria-hidden="true" className={cx('h-3 w-3 rounded-full', a.swatch)} />
                {a.label}
              </button>
            ))}
          </div>
        </div>

        <Field label="Data de início">
          {(p) => (
            <input
              {...p}
              type="date"
              className={inputClass}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          )}
        </Field>

        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-medium text-ink">Atividades</span>
          {activities.map((activity, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                className={cx(inputClass, 'flex-1')}
                value={activity.title}
                aria-label={`Título da atividade ${i + 1}`}
                placeholder={`Atividade ${i + 1}`}
                onChange={(e) =>
                  setActivities((list) =>
                    list.map((a, j) => (j === i ? { ...a, title: e.target.value } : a)),
                  )
                }
              />
              <input
                type="number"
                min={5}
                max={480}
                step={5}
                aria-label={`Duração da atividade ${i + 1} em minutos`}
                className={cx(inputClass, 'w-24')}
                value={activity.minutes}
                onChange={(e) =>
                  setActivities((list) =>
                    list.map((a, j) => (j === i ? { ...a, minutes: Number(e.target.value) } : a)),
                  )
                }
              />
              <button
                type="button"
                aria-label={`Remover atividade ${i + 1}`}
                disabled={activities.length === 1}
                onClick={() => setActivities((list) => list.filter((_, j) => j !== i))}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-black/[0.04] hover:text-ink disabled:opacity-30"
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </div>
          ))}
          <Button
            size="sm"
            variant="ghost"
            className="self-start"
            onClick={() => setActivities((list) => [...list, { title: '', minutes: 30 }])}
          >
            <Plus size={15} aria-hidden="true" /> Adicionar atividade
          </Button>
        </div>

        {error ? (
          <p role="alert" className="text-[13px] text-pink">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

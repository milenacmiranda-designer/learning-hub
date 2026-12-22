/**
 * Perfil: o que o painel precisa saber para falar com ela.
 *
 * Cada campo aqui muda alguma coisa visível — nome e foto no cabeçalho,
 * objetivo no card da trilha e na tela de estudo, data-alvo e nível no
 * diálogo de períodos, turno no aviso do dashboard, mínimo na versão curta do
 * plano, recompensa no card da trilha, autoavaliação no relatório. Campo que não muda nada
 * não entra: formulário que só coleta dado é decoração.
 */

import { useEffect, useRef, useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';

import { useStore } from '@/app/store';
import { activeRoadmaps } from '@/domain/metrics';
import { formatLongDate, todayKey } from '@/domain/dates';
import { uid } from '@/domain/id';
import { deleteBlob, getBlob, prepareImage, putBlob } from '@/storage/attachments';
import AssessmentEditor from './AssessmentEditor';
import RewardsEditor from './RewardsEditor';
import {
  Badge,
  Button,
  Card,
  Divider,
  Field,
  NoticeBar,
  cx,
  inputClass,
  textareaClass,
  useToast,
} from '@/components/ui';
import type { BestTime, SkillLevel, UserState } from '@/domain/types';

const TURNOS: { value: BestTime; label: string; hint: string }[] = [
  { value: 'manha', label: 'Manhã', hint: 'até meio-dia' },
  { value: 'tarde', label: 'Tarde', hint: 'meio-dia às 18h' },
  { value: 'noite', label: 'Noite', hint: 'depois das 18h' },
];

const MINIMOS = [5, 10, 15, 20];

const NIVEIS: { value: SkillLevel; label: string; minutos: number }[] = [
  { value: 'iniciante', label: 'Começando', minutos: 30 },
  { value: 'intermediario', label: 'Intermediário', minutos: 45 },
  { value: 'avancado', label: 'Avançado', minutos: 60 },
];

/** Ritmo diário sugerido para quem está nesse nível. */
export function suggestedMinutes(level: SkillLevel | null): number | null {
  return NIVEIS.find((n) => n.value === level)?.minutos ?? null;
}

/** Foto do perfil, ou as iniciais enquanto não houver uma. */
export function ProfileAvatar({ id, initials }: { id: string | null; initials: string }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setUrl(null);
      return;
    }
    let cancelado = false;
    let atual: string | null = null;
    getBlob(id)
      .then((blob) => {
        if (!blob || cancelado) return;
        atual = URL.createObjectURL(blob);
        setUrl(atual);
      })
      .catch(() => setUrl(null));
    return () => {
      cancelado = true;
      if (atual) URL.revokeObjectURL(atual);
    };
  }, [id]);

  if (url) return <img src={url} alt="" className="h-full w-full object-cover" />;
  return <span className="font-semibold text-green-dark">{initials}</span>;
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'ME';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

export default function ProfilePage() {
  const state = useStore((s) => s) as unknown as UserState;
  const saveProfile = useStore((s) => s.saveProfile);
  const saveGoal = useStore((s) => s.saveGoal);
  const toast = useToast();

  const profile = state.profile;
  const roadmaps = activeRoadmaps(state);
  const today = todayKey(state.settings.timezone);
  const fileInput = useRef<HTMLInputElement>(null);
  const [trocandoFoto, setTrocandoFoto] = useState(false);

  const chamada = profile.displayName.trim() || state.settings.name;

  async function trocarFoto(file: File) {
    setTrocandoFoto(true);
    try {
      const prepared = await prepareImage(file);
      const id = uid('avatar');
      await putBlob(id, prepared.blob);
      const anterior = profile.avatarId;
      saveProfile({ avatarId: id });
      if (anterior) await deleteBlob(anterior).catch(() => undefined);
      toast('Foto atualizada.');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Não consegui usar essa imagem.');
    } finally {
      setTrocandoFoto(false);
    }
  }

  return (
    <>
      <header className="mb-6">
        <h1 className="text-[28px] font-medium tracking-tight text-ink">Perfil</h1>
        <p className="mt-1 text-[14px] text-muted">
          Fica tudo neste navegador. Nada daqui é enviado para lugar nenhum.
        </p>
      </header>

      <Card className="mb-5 p-6">
        <div className="flex flex-wrap items-center gap-5">
          <div className="flex h-[88px] w-[88px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-sage-soft">
            <span className="text-[22px]">
              <ProfileAvatar id={profile.avatarId} initials={initialsOf(chamada)} />
            </span>
          </div>

          <div className="flex min-w-[220px] flex-1 flex-col gap-3">
            <Field label="Como quer ser chamada" hint="Aparece na saudação do dashboard.">
              {(p) => (
                <input
                  {...p}
                  className={inputClass}
                  defaultValue={profile.displayName}
                  placeholder={state.settings.name}
                  onBlur={(e) => saveProfile({ displayName: e.target.value.trim() })}
                />
              )}
            </Field>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="ghost"
                onClick={() => fileInput.current?.click()}
                disabled={trocandoFoto}
              >
                <Camera size={14} aria-hidden="true" />
                {trocandoFoto ? 'Processando…' : profile.avatarId ? 'Trocar foto' : 'Adicionar foto'}
              </Button>
              {profile.avatarId ? (
                <Button
                  variant="ghost"
                  onClick={() => {
                    const id = profile.avatarId;
                    saveProfile({ avatarId: null });
                    if (id) void deleteBlob(id).catch(() => undefined);
                  }}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  Remover
                </Button>
              ) : null}
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                className="hidden"
                aria-label="Escolher foto de perfil"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void trocarFoto(file);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
        </div>
      </Card>

      <Card className="mb-5 p-6">
        <h2 className="text-[16px] font-medium text-ink">Quando você rende mais</h2>
        <p className="mt-1 text-[13px] text-muted">
          No seu turno, o dashboard lembra do que está planejado em vez de ficar calado.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {TURNOS.map((t) => {
            const ativo = profile.bestTime === t.value;
            return (
              <button
                key={t.value}
                type="button"
                aria-pressed={ativo}
                onClick={() => saveProfile({ bestTime: ativo ? null : t.value })}
                className={cx(
                  'rounded-full px-4 py-2 text-[13px] font-medium transition-colors',
                  ativo ? 'bg-green-deep text-white' : 'bg-black/[0.04] text-muted hover:text-ink',
                )}
              >
                {t.label}
                <span className={cx('ml-2 text-[11px]', ativo ? 'text-white/70' : 'text-faint')}>
                  {t.hint}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="mb-5 p-6">
        <h2 className="text-[16px] font-medium text-ink">Num dia difícil, quanto você consegue?</h2>
        <p className="mt-1 text-[13px] text-muted">
          O dashboard passa a oferecer uma versão curta do plano, para o dia não se perder inteiro.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {MINIMOS.map((m) => {
            const ativo = profile.minimumMinutes === m;
            return (
              <button
                key={m}
                type="button"
                aria-pressed={ativo}
                onClick={() => saveProfile({ minimumMinutes: ativo ? null : m })}
                className={cx(
                  'tabular rounded-full px-4 py-2 text-[13px] font-medium transition-colors',
                  ativo ? 'bg-green-deep text-white' : 'bg-black/[0.04] text-muted hover:text-ink',
                )}
              >
                {m} min
              </button>
            );
          })}
        </div>
      </Card>

      <h2 className="mb-3 mt-7 text-[16px] font-medium text-ink">Suas trilhas</h2>

      <div className="flex flex-col gap-4">
        {roadmaps.map((r) => {
          const goal = profile.goals[r.id] ?? { objective: '', targetDate: null, level: null };
          const atrasada = goal.targetDate !== null && goal.targetDate < today;

          return (
            <Card key={r.id} className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[15px] font-medium text-ink">{r.title}</h3>
                {goal.targetDate ? (
                  <Badge tone={atrasada ? 'warn' : 'sage'}>
                    {atrasada ? 'data já passou' : formatLongDate(goal.targetDate)}
                  </Badge>
                ) : null}
              </div>

              <div className="mt-4 flex flex-col gap-4">
                <Field
                  label="Objetivo"
                  hint="Aparece no card da trilha e na tela de estudo, para lembrar por que você começou."
                >
                  {(p) => (
                    <textarea
                      {...p}
                      className={cx(textareaClass, 'min-h-[72px]')}
                      defaultValue={goal.objective}
                      placeholder="Conduzir a reunião de kickoff em inglês sem travar."
                      onBlur={(e) => saveGoal(r.id, { objective: e.target.value })}
                    />
                  )}
                </Field>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Para quando" hint="A data que importa de verdade, não o fim do período de estudo.">
                    {(p) => (
                      <input
                        {...p}
                        type="date"
                        className={inputClass}
                        defaultValue={goal.targetDate ?? ''}
                        onChange={(e) => saveGoal(r.id, { targetDate: e.target.value || null })}
                      />
                    )}
                  </Field>

                  <Field label="Onde você está" hint="Sugere um ritmo quando você define o período.">
                    {(p) => (
                      <select
                        {...p}
                        className={inputClass}
                        value={goal.level ?? ''}
                        onChange={(e) =>
                          saveGoal(r.id, { level: (e.target.value || null) as SkillLevel | null })
                        }
                      >
                        <option value="">Não informado</option>
                        {NIVEIS.map((n) => (
                          <option key={n.value} value={n.value}>
                            {n.label} · sugere {n.minutos} min/dia
                          </option>
                        ))}
                      </select>
                    )}
                  </Field>
                </div>

                <Divider />
                <RewardsEditor roadmapId={r.id} />
                <Divider />
                <AssessmentEditor roadmapId={r.id} roadmapTitle={r.title} />
              </div>
            </Card>
          );
        })}
      </div>

      <div className="mt-6">
        <NoticeBar>
          A data-alvo não corta nada do seu plano: ela entra como sugestão quando você define o
          período da trilha, e a projeção avisa se o ritmo atual chega a tempo.
        </NoticeBar>
      </div>
    </>
  );
}

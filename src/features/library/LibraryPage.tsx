/**
 * Biblioteca: recursos, vocabulário, flashcards e projetos práticos.
 *
 * Os links vêm dos roadmaps e são exibidos como não verificados, porque
 * nenhuma verificação de rede foi feita. Nada de duração ou transcrição
 * inventada.
 */

import { useMemo, useState } from 'react';
import { BookmarkCheck, Heart, Search, RotateCcw, Check, X } from 'lucide-react';
import { useStore } from '@/app/store';
import ResourceLink from '@/components/ResourceLink';
import { seed } from '@/domain/seed';
import { STATUS_LABEL, isDue } from '@/domain/review';
import {
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  cx,
  inputClass,
  useToast,
} from '@/components/ui';
import type { UserState } from '@/domain/types';

type Tab = 'resources' | 'vocabulary' | 'flashcards' | 'projects';
type VocabFilter = 'all' | 'base' | 'professional' | 'favorites' | 'due';

export default function LibraryPage() {
  const state = useStore((s) => s) as unknown as UserState;
  const review = useStore((s) => s.reviewVocabulary);
  const toggleFavorite = useStore((s) => s.toggleVocabularyFavorite);
  const setSentence = useStore((s) => s.setVocabularySentence);
  const setProject = useStore((s) => s.setProject);
  const toast = useToast();

  const [tab, setTab] = useState<Tab>('resources');
  const [query, setQuery] = useState('');
  const [roadmapFilter, setRoadmapFilter] = useState<string>('all');
  const [vocabFilter, setVocabFilter] = useState<VocabFilter>('all');
  const [weekFilter, setWeekFilter] = useState<string>('all');
  const [cardIndex, setCardIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const tz = state.settings.timezone;
  const q = query.trim().toLowerCase();

  const resources = useMemo(
    () =>
      seed.resources.filter((r) => {
        if (roadmapFilter !== 'all' && r.roadmapId !== roadmapFilter) return false;
        if (!q) return true;
        return r.label.toLowerCase().includes(q) || r.url.toLowerCase().includes(q);
      }),
    [roadmapFilter, q],
  );

  const vocabulary = useMemo(
    () =>
      seed.vocabulary.filter((v) => {
        const record = state.vocabulary[v.id];
        if (weekFilter !== 'all' && String(v.weekNumber) !== weekFilter) return false;
        if (vocabFilter === 'base' && v.track !== 'base') return false;
        if (vocabFilter === 'professional' && v.track !== 'professional') return false;
        if (vocabFilter === 'favorites' && !record?.favorite) return false;
        if (vocabFilter === 'due' && !isDue(record, tz)) return false;
        if (!q) return true;
        return (
          v.term.toLowerCase().includes(q) ||
          v.translation.toLowerCase().includes(q) ||
          v.example.toLowerCase().includes(q)
        );
      }),
    [state.vocabulary, vocabFilter, weekFilter, q, tz],
  );

  const linkStats = useMemo(() => {
    const all = seed.resources;
    const dates = all.map((r) => r.verifiedAt).filter(Boolean) as string[];
    const latest = dates.sort().at(-1);
    return {
      verified: all.filter((r) => r.verification === 'verified').length,
      broken: all.filter((r) => r.verification === 'broken').length,
      inconclusive: all.filter((r) => r.verification === 'inconclusive').length,
      unverified: all.filter((r) => r.verification === 'unverified').length,
      uniqueUrls: new Set(all.map((r) => r.url)).size,
      checkedAt: latest ? new Date(latest).toLocaleDateString('pt-BR') : null,
    };
  }, []);

  const deck = useMemo(() => {
    const due = seed.vocabulary.filter((v) => isDue(state.vocabulary[v.id], tz));
    if (due.length) return due;
    return seed.vocabulary.filter((v) => !state.vocabulary[v.id]).slice(0, 25);
  }, [state.vocabulary, tz]);

  const current = deck[cardIndex % Math.max(1, deck.length)];

  const counts = useMemo(() => {
    const values = Object.values(state.vocabulary);
    return {
      mastered: values.filter((v) => v.status === 'mastered').length,
      review: values.filter((v) => v.status === 'review').length,
      learning: values.filter((v) => v.status === 'learning').length,
      due: seed.vocabulary.filter((v) => isDue(state.vocabulary[v.id], tz)).length,
    };
  }, [state.vocabulary, tz]);

  const TABS: [Tab, string][] = [
    ['resources', `Recursos (${seed.resources.length})`],
    ['vocabulary', `Vocabulário (${seed.vocabulary.length})`],
    ['flashcards', 'Flashcards'],
    ['projects', `Projetos (${seed.projects.length})`],
  ];

  return (
    <>
      <div className="mb-6">
        <h1 className="text-[30px] font-medium tracking-[-0.02em] text-ink">Biblioteca</h1>
        <p className="mt-2 text-[14px] text-muted">
          Tudo que veio dos roadmaps: materiais, vocabulário, revisão espaçada e projetos.
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Seções da biblioteca"
        className="mb-5 flex flex-wrap gap-2 rounded-full border border-border bg-white p-1.5"
      >
        {TABS.map(([value, label]) => (
          <button
            key={value}
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={cx(
              'rounded-full px-4 py-2 text-[13px] font-medium transition-colors',
              tab === value ? 'bg-green-deep text-white' : 'text-muted hover:text-ink',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Busca comum a recursos e vocabulário */}
      {tab === 'resources' || tab === 'vocabulary' ? (
        <Card className="mb-5 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[240px] flex-1">
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint"
              />
              <input
                className={cx(inputClass, 'pl-10')}
                placeholder="Buscar…"
                aria-label="Buscar na biblioteca"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            {tab === 'resources' ? (
              <select
                className={cx(inputClass, 'w-auto min-w-[180px]')}
                aria-label="Filtrar por trilha"
                value={roadmapFilter}
                onChange={(e) => setRoadmapFilter(e.target.value)}
              >
                <option value="all">Todas as trilhas</option>
                {seed.roadmaps.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            ) : (
              <>
                <select
                  className={cx(inputClass, 'w-auto min-w-[170px]')}
                  aria-label="Filtrar vocabulário"
                  value={vocabFilter}
                  onChange={(e) => setVocabFilter(e.target.value as VocabFilter)}
                >
                  <option value="all">Todos (25/semana)</option>
                  <option value="base">Base (10/semana)</option>
                  <option value="professional">Profissional (15/semana)</option>
                  <option value="favorites">Favoritos</option>
                  <option value="due">Revisão vencida</option>
                </select>
                <select
                  className={cx(inputClass, 'w-auto min-w-[140px]')}
                  aria-label="Filtrar por semana"
                  value={weekFilter}
                  onChange={(e) => setWeekFilter(e.target.value)}
                >
                  <option value="all">Todas as semanas</option>
                  {Array.from({ length: 16 }, (_, i) => i + 1).map((w) => (
                    <option key={w} value={String(w)}>
                      Semana {String(w).padStart(2, '0')}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        </Card>
      ) : null}

      {/* ------------------------------------------------------- recursos */}
      {tab === 'resources' ? (
        <Card className="p-6">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Badge tone="sage">{linkStats.verified} verificados</Badge>
            {linkStats.broken ? <Badge tone="warn">{linkStats.broken} inacessíveis</Badge> : null}
            {linkStats.inconclusive ? (
              <Badge tone="neutral">{linkStats.inconclusive} inconclusivos</Badge>
            ) : null}
            {linkStats.unverified ? (
              <Badge tone="neutral">{linkStats.unverified} não verificados</Badge>
            ) : null}
            <span className="text-[12px] text-muted">
              {resources.length} recursos apontando para {linkStats.uniqueUrls} endereços distintos
              {linkStats.checkedAt ? `, checados em ${linkStats.checkedAt}` : ''}.
            </span>
          </div>
          <p className="mb-4 text-[12px] text-muted">
            Um endereço que responde confirma que a página existe, não que haja uma aula específica
            ali. A maioria é ponto de partida: canal ou biblioteca.
          </p>
          {resources.length ? (
            <ul className="flex flex-col divide-y divide-border-soft">
              {resources.map((r) => (
                <li key={r.id} className="flex flex-wrap items-start gap-3 py-3">
                  <ResourceLink resource={r} className="flex-1" />
                  <Badge tone="neutral">{r.roadmapId === 'figma' ? 'Figma' : 'Inglês'}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Nenhum recurso encontrado" description="Tente outro termo ou filtro." />
          )}
        </Card>
      ) : null}

      {/* ---------------------------------------------------- vocabulário */}
      {tab === 'vocabulary' ? (
        <Card className="p-6">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Badge tone="sage">{counts.mastered} em domínio</Badge>
            <Badge tone="pink">{counts.review} em revisão</Badge>
            <Badge tone="neutral">{counts.learning} em aprendizado</Badge>
            {counts.due ? <Badge tone="warn">{counts.due} vencidas</Badge> : null}
            <span className="text-[12px] text-muted">
              Mostrando {vocabulary.length} de {seed.vocabulary.length}
            </span>
          </div>

          {vocabulary.length ? (
            <ul className="flex flex-col divide-y divide-border-soft">
              {vocabulary.slice(0, 200).map((v) => {
                const record = state.vocabulary[v.id];
                return (
                  <li key={v.id} className="py-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-medium text-ink">
                          {v.term}
                          <span className="ml-2 text-[13px] font-normal text-muted">
                            {v.translation}
                          </span>
                        </p>
                        <p className="mt-1 text-[13px] italic text-muted">{v.example}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge tone={v.track === 'base' ? 'neutral' : 'pink'}>
                          {v.track === 'base' ? 'Base' : 'Profissional'}
                        </Badge>
                        <Badge tone="neutral">S{String(v.weekNumber).padStart(2, '0')}</Badge>
                        {record ? (
                          <Badge tone={record.status === 'mastered' ? 'sage' : 'neutral'}>
                            {STATUS_LABEL[record.status]}
                          </Badge>
                        ) : null}
                        <button
                          type="button"
                          aria-label={record?.favorite ? `Remover ${v.term} dos favoritos` : `Favoritar ${v.term}`}
                          aria-pressed={Boolean(record?.favorite)}
                          onClick={() => toggleFavorite(v.id)}
                          className={cx(
                            'inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors',
                            record?.favorite ? 'bg-pink-soft text-pink' : 'text-faint hover:text-pink',
                          )}
                        >
                          <Heart
                            size={15}
                            fill={record?.favorite ? 'currentColor' : 'none'}
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    </div>
                    <input
                      className="mt-2.5 h-9 w-full rounded-full border border-border bg-white px-3.5 text-[13px] text-ink placeholder:text-faint focus:border-pink focus:outline-none"
                      placeholder="Sua frase com esta expressão (evidência de produção)"
                      aria-label={`Frase própria para ${v.term}`}
                      defaultValue={record?.ownSentence ?? ''}
                      onBlur={(e) => {
                        if (e.target.value !== (record?.ownSentence ?? '')) {
                          setSentence(v.id, e.target.value);
                        }
                      }}
                    />
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState title="Nenhum item encontrado" description="Ajuste a busca ou os filtros." />
          )}

          {vocabulary.length > 200 ? (
            <p className="mt-4 text-center text-[12px] text-muted">
              Mostrando os primeiros 200 de {vocabulary.length}. Refine a busca para ver o resto.
            </p>
          ) : null}
        </Card>
      ) : null}

      {/* ----------------------------------------------------- flashcards */}
      {tab === 'flashcards' ? (
        <Card className="p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-medium text-ink">Revisão espaçada</h2>
              <p className="mt-1 text-[13px] text-muted">
                Intervalos de 1, 3, 7, 14 e 30 dias. Errar recua um passo, não zera tudo.
              </p>
            </div>
            <Badge tone={counts.due ? 'warn' : 'sage'}>
              {counts.due ? `${counts.due} para revisar hoje` : 'Nenhuma revisão vencida'}
            </Badge>
          </div>

          {current ? (
            <div className="mx-auto max-w-[520px]">
              <div className="rounded-[20px] border border-border-soft bg-white p-8 text-center shadow-[var(--shadow-card)]">
                <p className="text-[12px] uppercase tracking-wider text-faint">
                  Semana {String(current.weekNumber).padStart(2, '0')} ·{' '}
                  {current.track === 'base' ? 'Base' : 'Profissional'}
                </p>
                <p className="mt-4 text-[26px] font-medium text-ink">{current.term}</p>

                {revealed ? (
                  <>
                    <p className="mt-4 text-[16px] text-ink">{current.translation}</p>
                    <p className="mt-2 text-[14px] italic text-muted">{current.example}</p>
                  </>
                ) : (
                  <Button
                    variant="secondary"
                    className="mt-6"
                    onClick={() => setRevealed(true)}
                  >
                    Mostrar resposta
                  </Button>
                )}
              </div>

              {revealed ? (
                <div className="mt-5 flex justify-center gap-3">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      review(current.id, false);
                      setRevealed(false);
                      setCardIndex((i) => i + 1);
                    }}
                  >
                    <X size={15} aria-hidden="true" /> Não lembrei
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => {
                      review(current.id, true);
                      setRevealed(false);
                      setCardIndex((i) => i + 1);
                      toast('Revisão registrada.');
                    }}
                  >
                    <Check size={15} aria-hidden="true" /> Acertei
                  </Button>
                </div>
              ) : null}

              <div className="mt-5 flex items-center justify-center gap-3 text-[12px] text-muted">
                <span>
                  Carta {(cardIndex % deck.length) + 1} de {deck.length}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCardIndex(0);
                    setRevealed(false);
                  }}
                  className="inline-flex items-center gap-1 text-pink underline underline-offset-2"
                >
                  <RotateCcw size={12} aria-hidden="true" /> Recomeçar
                </button>
              </div>

              <p className="mt-6 text-center text-[12px] text-faint">
                Domínio exige frase própria registrada, não só acertar a carta.
              </p>
            </div>
          ) : (
            <EmptyState
              icon={<BookmarkCheck size={26} strokeWidth={1.6} aria-hidden="true" />}
              title="Nada para revisar agora"
              description="Estude novas palavras na aba Vocabulário para alimentar as revisões."
            />
          )}
        </Card>
      ) : null}

      {/* -------------------------------------------------------- projetos */}
      {tab === 'projects' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {seed.projects.map((project) => {
            const record = state.projects[project.id];
            return (
              <Card key={project.id} className="p-6">
                <Badge tone="sage">
                  Módulo {String(project.moduleOrder).padStart(2, '0')} · Semanas{' '}
                  {project.weekNumbers.join(' e ')}
                </Badge>
                <p className="mt-3 text-[15px] leading-relaxed text-ink">{project.title}</p>
                <Divider className="my-4" />
                <div className="flex flex-wrap items-center gap-2">
                  {(['todo', 'in-progress', 'done'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      aria-pressed={(record?.status ?? 'todo') === status}
                      onClick={() => setProject(project.id, { status })}
                      className={cx(
                        'rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-colors',
                        (record?.status ?? 'todo') === status
                          ? 'bg-green-deep text-white'
                          : 'bg-black/[0.04] text-muted hover:text-ink',
                      )}
                    >
                      {status === 'todo' ? 'A fazer' : status === 'in-progress' ? 'Em andamento' : 'Concluído'}
                    </button>
                  ))}
                </div>
                <input
                  className="mt-3 h-10 w-full rounded-full border border-border bg-white px-3.5 text-[13px] text-ink placeholder:text-faint focus:border-pink focus:outline-none"
                  placeholder="Link do Figma, GitHub ou case"
                  aria-label={`Link do projeto do módulo ${project.moduleOrder}`}
                  defaultValue={record?.link ?? ''}
                  onBlur={(e) => setProject(project.id, { link: e.target.value })}
                />
              </Card>
            );
          })}
        </div>
      ) : null}
    </>
  );
}

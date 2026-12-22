/**
 * Notas: diário de estudo com busca, tags, edição e exportação.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Download, ImagePlus, Link2, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useStore } from '@/app/store';
import { activeRoadmaps } from '@/domain/metrics';
import { roadmapsById } from '@/domain/seed';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  cx,
  inputClass,
  textareaClass,
  useToast,
} from '@/components/ui';
import { uid } from '@/domain/id';
import { labelFor, safeUrl } from '@/domain/links';
import { collectGarbage, prepareImage, putBlob } from '@/storage/attachments';
import { prepareDownloads, saveFile, saveMessage } from '@/storage/download';
import { todayKey } from '@/domain/dates';
import { AttachmentThumb, AttachmentViewer, LinkRow, formatBytes } from './attachments';
import type { NoteAttachment, NoteLink, UserState } from '@/domain/types';

export default function NotesPage() {
  const state = useStore((s) => s) as unknown as UserState;
  const addNote = useStore((s) => s.addNote);
  const updateNote = useStore((s) => s.updateNote);
  const deleteNote = useStore((s) => s.deleteNote);
  const toast = useToast();

  const [query, setQuery] = useState('');
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [roadmapId, setRoadmapId] = useState<string>('');
  const [tags, setTags] = useState('');
  const [links, setLinks] = useState<NoteLink[]>([]);
  const [attachments, setAttachments] = useState<NoteAttachment[]>([]);
  const [linkDraft, setLinkDraft] = useState('');
  const [attaching, setAttaching] = useState(false);
  const [viewing, setViewing] = useState<NoteAttachment | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  /**
   * Varre binários sem dono uma vez por abertura da página.
   *
   * Não ao salvar nem ao excluir, de propósito: excluir uma nota deixa um
   * aviso com "desfazer", e apagar os bytes nesse instante devolveria a nota
   * com anexos quebrados. Ao carregar a página não há desfazer pendente, e um
   * print abandonado espera no máximo até a próxima visita.
   */
  useEffect(() => {
    const live = useStore.getState().notes.flatMap((n) => n.attachments.map((a) => a.id));
    void collectGarbage(live).catch(() => undefined);
  }, []);

  /**
   * "Nova nota" do menu rápido chega pelo estado da rota. Se já há uma nota
   * aberta, ela fica como está: o rascunho não pode sumir. O estado é limpo em
   * seguida, senão recarregar a página abriria o editor de novo.
   */
  const navigate = useNavigate();
  const location = useLocation();
  const titleInput = useRef<HTMLInputElement>(null);
  const wantsCompose = Boolean((location.state as { compose?: boolean } | null)?.compose);
  const [focusTitle, setFocusTitle] = useState(false);
  useEffect(() => {
    if (!wantsCompose) return;
    if (!editing) setComposing(true);
    setFocusTitle(true);
    navigate('.', { replace: true, state: null });
  }, [wantsCompose, editing, navigate]);
  useEffect(() => {
    if (!focusTitle || !titleInput.current) return;
    titleInput.current.focus();
    setFocusTitle(false);
  }, [focusTitle, composing, editing]);

  const roadmaps = activeRoadmaps(state);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const n of state.notes) for (const t of n.tags) set.add(t);
    return [...set].sort();
  }, [state.notes]);

  const notes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.notes.filter((n) => {
      if (tagFilter && !n.tags.includes(tagFilter)) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.body.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [state.notes, query, tagFilter]);

  function resetForm() {
    setTitle('');
    setBody('');
    setRoadmapId('');
    setTags('');
    setLinks([]);
    setAttachments([]);
    setLinkDraft('');
    setComposing(false);
    setEditing(null);
  }

  function addLinkFromDraft() {
    const safe = safeUrl(linkDraft);
    if (!safe) {
      toast('Esse endereço não parece um link http ou https.');
      return;
    }
    setLinks((current) => [
      ...current,
      { id: uid('link'), url: safe, label: labelFor(safe), addedAt: new Date().toISOString() },
    ]);
    setLinkDraft('');
  }

  /** Aceita arquivo escolhido no seletor e imagem colada com Ctrl+V. */
  async function attachImages(files: FileList | File[]) {
    const images = [...files].filter((f) => f.type.startsWith('image/'));
    if (!images.length) {
      toast('Só dá para anexar imagem por aqui.');
      return;
    }

    setAttaching(true);
    try {
      for (const file of images) {
        const prepared = await prepareImage(file);
        const id = uid('att');
        await putBlob(id, prepared.blob);
        setAttachments((current) => [
          ...current,
          {
            id,
            name: file.name || 'print.webp',
            mime: prepared.mime,
            bytes: prepared.blob.size,
            width: prepared.width,
            height: prepared.height,
            addedAt: new Date().toISOString(),
          },
        ]);
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Não consegui anexar essa imagem.');
    } finally {
      setAttaching(false);
    }
  }

  function save() {
    if (!title.trim() && !body.trim()) return;
    const parsedTags = tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    if (editing) {
      updateNote(editing, {
        title: title.trim() || 'Sem título',
        body: body.trim(),
        roadmapId: roadmapId || null,
        tags: parsedTags,
        links,
        attachments,
      });
      toast('Nota atualizada.');
    } else {
      addNote({
        title: title.trim() || 'Sem título',
        body: body.trim(),
        roadmapId: roadmapId || null,
        lessonId: null,
        tags: parsedTags,
        links,
        attachments,
      });
      toast('Nota criada.');
    }
    resetForm();
  }

  useEffect(prepareDownloads, []);

  async function exportNotes() {
    const lines = state.notes
      .map(
        (n) =>
          `## ${n.title}\n\n_${new Date(n.createdAt).toLocaleString('pt-BR')}${
            n.roadmapId ? ` · ${roadmapsById.get(n.roadmapId)?.title ?? n.roadmapId}` : ''
          }_\n\n${n.body}\n${n.tags.length ? `\nTags: ${n.tags.join(', ')}\n` : ''}`,
      )
      .join('\n---\n\n');
    const filename = `notas-learning-hub-${todayKey(state.settings.timezone)}.md`;
    const outcome = await saveFile(filename, `# Notas — Learning Hub\n\n${lines}`);
    toast(saveMessage(outcome, 'Notas exportadas em Markdown.'));
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] font-medium tracking-[-0.02em] text-ink">Notas</h1>
          <p className="mt-2 text-[14px] text-muted">
            Dúvidas, erros, expressões novas e próximos passos.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => void exportNotes()} disabled={!state.notes.length}>
            <Download size={15} aria-hidden="true" /> Exportar
          </Button>
          <Button variant="primary" onClick={() => { resetForm(); setComposing(true); }}>
            <Plus size={16} aria-hidden="true" /> Nova nota
          </Button>
        </div>
      </div>

      {composing || editing ? (
        <Card className="mb-5 p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-[17px] font-medium text-ink">
              {editing ? 'Editar nota' : 'Nova nota'}
            </h2>
            <button
              type="button"
              aria-label="Cancelar"
              onClick={resetForm}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-black/[0.04] hover:text-ink"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          <div
            className="mt-4 flex flex-col gap-4"
            onPaste={(e) => {
              const files = [...e.clipboardData.items]
                .filter((i) => i.kind === 'file')
                .map((i) => i.getAsFile())
                .filter((f): f is File => Boolean(f));
              if (files.length) {
                e.preventDefault();
                void attachImages(files);
              }
            }}
          >
            <Field label="Título">
              {(p) => (
                <input
                  {...p}
                  ref={titleInput}
                  className={inputClass}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Erros recorrentes no speaking"
                />
              )}
            </Field>
            <Field label="Conteúdo">
              {(p) => (
                <textarea
                  {...p}
                  className={textareaClass}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="O que você percebeu, o que ficou em dúvida, o que fazer em seguida."
                />
              )}
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Trilha">
                {(p) => (
                  <select
                    {...p}
                    className={inputClass}
                    value={roadmapId}
                    onChange={(e) => setRoadmapId(e.target.value)}
                  >
                    <option value="">Nenhuma</option>
                    {roadmaps.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field label="Tags" hint="Separe por vírgula.">
                {(p) => (
                  <input
                    {...p}
                    className={inputClass}
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    placeholder="dúvida, speaking"
                  />
                )}
              </Field>
            </div>
            <div className="rounded-[14px] border border-black/[0.06] bg-black/[0.015] p-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-[13px] font-medium text-ink">Links e prints</h3>
                <span className="text-[12px] text-faint">
                  Cole um print com Ctrl+V em qualquer lugar deste formulário.
                </span>
              </div>

              <div className="mt-3 flex gap-2">
                <input
                  className={cx(inputClass, 'flex-1')}
                  value={linkDraft}
                  aria-label="Endereço do link"
                  placeholder="figma.com/community/file/..."
                  onChange={(e) => setLinkDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addLinkFromDraft();
                    }
                  }}
                />
                <Button variant="ghost" onClick={addLinkFromDraft} disabled={!linkDraft.trim()}>
                  <Link2 size={14} aria-hidden="true" />
                  Adicionar link
                </Button>
              </div>

              {links.length ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {links.map((link) => (
                    <LinkRow
                      key={link.id}
                      link={link}
                      onRemove={() => setLinks((c) => c.filter((l) => l.id !== link.id))}
                    />
                  ))}
                </div>
              ) : null}

              <div className="mt-4 flex items-center gap-3">
                <Button
                  variant="ghost"
                  onClick={() => fileInput.current?.click()}
                  disabled={attaching}
                >
                  <ImagePlus size={14} aria-hidden="true" />
                  {attaching ? 'Anexando…' : 'Anexar print'}
                </Button>
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  aria-label="Escolher imagem para anexar"
                  onChange={(e) => {
                    if (e.target.files?.length) void attachImages(e.target.files);
                    e.target.value = '';
                  }}
                />
                {attachments.length ? (
                  <span className="text-[12px] text-faint">
                    {attachments.length} {attachments.length === 1 ? 'print' : 'prints'} ·{' '}
                    {formatBytes(attachments.reduce((sum, a) => sum + a.bytes, 0))}
                  </span>
                ) : null}
              </div>

              {attachments.length ? (
                <div className="mt-3 flex flex-wrap gap-3">
                  {attachments.map((att) => (
                    <AttachmentThumb
                      key={att.id}
                      attachment={att}
                      onOpen={() => setViewing(att)}
                      onRemove={() => setAttachments((c) => c.filter((a) => a.id !== att.id))}
                    />
                  ))}
                </div>
              ) : null}
            </div>

            <div className="flex gap-2">
              <Button variant="primary" onClick={save}>
                {editing ? 'Salvar alterações' : 'Criar nota'}
              </Button>
              <Button variant="ghost" onClick={resetForm}>
                Cancelar
              </Button>
            </div>
          </div>
        </Card>
      ) : null}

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
              placeholder="Buscar nas notas…"
              aria-label="Buscar nas notas"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {allTags.length ? (
            <div className="flex flex-wrap gap-1.5">
              {allTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={tagFilter === tag}
                  onClick={() => setTagFilter(tagFilter === tag ? null : tag)}
                  className={cx(
                    'rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors',
                    tagFilter === tag
                      ? 'bg-green-deep text-white'
                      : 'bg-black/[0.04] text-muted hover:text-ink',
                  )}
                >
                  {tag}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </Card>

      {notes.length ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {notes.map((note) => (
            <Card key={note.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-[16px] font-medium text-ink">{note.title}</h2>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    aria-label={`Editar ${note.title}`}
                    onClick={() => {
                      setEditing(note.id);
                      setComposing(false);
                      setTitle(note.title);
                      setBody(note.body);
                      setRoadmapId(note.roadmapId ?? '');
                      setTags(note.tags.join(', '));
                      setLinks(note.links);
                      setAttachments(note.attachments);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-black/[0.04] hover:text-ink"
                  >
                    <Pencil size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Excluir ${note.title}`}
                    onClick={() => {
                      const snapshot = note;
                      deleteNote(note.id);
                      toast('Nota excluída.', () =>
                        addNote({
                          title: snapshot.title,
                          body: snapshot.body,
                          roadmapId: snapshot.roadmapId,
                          lessonId: snapshot.lessonId,
                          tags: snapshot.tags,
                          links: snapshot.links,
                          attachments: snapshot.attachments,
                        }),
                      );
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-black/[0.04] hover:text-pink"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <p className="mt-2 whitespace-pre-wrap text-[14px] leading-relaxed text-muted">
                {note.body}
              </p>

              {note.attachments.length ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {note.attachments.map((att) => (
                    <AttachmentThumb
                      key={att.id}
                      attachment={att}
                      onOpen={() => setViewing(att)}
                    />
                  ))}
                </div>
              ) : null}

              {note.links.length ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {note.links.map((link) => (
                    <LinkRow key={link.id} link={link} />
                  ))}
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {note.roadmapId ? (
                  <Badge tone={note.roadmapId === 'figma' ? 'sage' : 'pink'}>
                    {roadmapsById.get(note.roadmapId)?.title ??
                      state.customRoadmaps.find((r) => r.id === note.roadmapId)?.title ??
                      'Trilha'}
                  </Badge>
                ) : null}
                {note.tags.map((t) => (
                  <Badge key={t} tone="neutral">
                    {t}
                  </Badge>
                ))}
                <span className="ml-auto text-[11px] text-faint">
                  {new Date(note.updatedAt).toLocaleDateString('pt-BR')}
                </span>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-8">
          <EmptyState
            title={state.notes.length ? 'Nenhuma nota encontrada' : 'Nenhuma nota ainda'}
            description={
              state.notes.length
                ? 'Ajuste a busca ou remova o filtro de tag.'
                : 'Registre dúvidas e erros enquanto estuda: é o que torna a revisão útil depois.'
            }
            action={
              state.notes.length ? null : (
                <Button variant="primary" onClick={() => setComposing(true)}>
                  Criar primeira nota
                </Button>
              )
            }
          />
        </Card>
      )}

      <AttachmentViewer attachment={viewing} onClose={() => setViewing(null)} />
    </>
  );
}

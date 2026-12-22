/**
 * Configurações, exportação e importação.
 *
 * A importação passa por validação e preview: nada é aplicado antes da
 * confirmação, e o estado anterior vira backup automaticamente.
 */

import { useEffect, useRef, useState } from 'react';
import { Download, Upload, RotateCcw, Play } from 'lucide-react';
import {
  Button,
  Divider,
  Field,
  Modal,
  NoticeBar,
  cx,
  inputClass,
  useToast,
} from '@/components/ui';
import { useStore } from '@/app/store';
import { exportState, parseImport, type ImportResult } from '@/storage/persist';
import { prepareDownloads, saveFile, saveMessage } from '@/storage/download';
import { WEEKDAY_LABELS, todayKey } from '@/domain/dates';
import type { UserState } from '@/domain/types';

const TIMEZONES = [
  'America/Fortaleza',
  'America/Sao_Paulo',
  'America/Manaus',
  'America/Belem',
  'Europe/Lisbon',
  'Europe/London',
  'UTC',
];

export default function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const state = useStore((s) => s) as unknown as UserState;
  const updateSettings = useStore((s) => s.updateSettings);
  const replaceState = useStore((s) => s.replaceState);
  const resetAll = useStore((s) => s.resetAll);
  const enableDemo = useStore((s) => s.enableDemo);
  const disableDemo = useStore((s) => s.disableDemo);
  const toast = useToast();

  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(prepareDownloads, []);

  async function download() {
    const filename = `learning-hub-${todayKey(state.settings.timezone)}.json`;
    toast(saveMessage(await saveFile(filename, exportState(state)), 'Backup exportado.'));
  }

  async function onFile(file: File) {
    const text = await file.text();
    setPreview(parseImport(text));
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        setPreview(null);
        setConfirmReset(false);
        onClose();
      }}
      title="Configurações"
      description="Suas preferências e seus dados ficam apenas neste navegador."
      width={640}
    >
      <div className="flex flex-col gap-5">
        <Field label="Nome">
          {(p) => (
            <input
              {...p}
              className={inputClass}
              value={state.settings.name}
              onChange={(e) => updateSettings({ name: e.target.value })}
            />
          )}
        </Field>

        <Field label="Fuso horário" hint="Define a saudação, a data de hoje e a contagem de dias.">
          {(p) => (
            <select
              {...p}
              className={inputClass}
              value={state.settings.timezone}
              onChange={(e) => updateSettings({ timezone: e.target.value })}
            >
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          )}
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Duração padrão do Focus Time (min)">
            {(p) => (
              <input
                {...p}
                type="number"
                min={1}
                max={240}
                className={inputClass}
                value={state.settings.timerMinutes}
                onChange={(e) => updateSettings({ timerMinutes: Number(e.target.value) })}
              />
            )}
          </Field>
          <Field label="Minutos disponíveis por dia" hint="Usado ao montar o planejamento.">
            {(p) => (
              <input
                {...p}
                type="number"
                min={10}
                max={720}
                step={10}
                className={inputClass}
                value={state.settings.dailyMinutes}
                onChange={(e) => updateSettings({ dailyMinutes: Number(e.target.value) })}
              />
            )}
          </Field>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-[13px] font-medium text-ink">Dias disponíveis</legend>
          <div className="flex flex-wrap gap-2">
            {WEEKDAY_LABELS.map((label, index) => {
              const active = state.settings.availableWeekdays.includes(index);
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    updateSettings({
                      availableWeekdays: active
                        ? state.settings.availableWeekdays.filter((d) => d !== index)
                        : [...state.settings.availableWeekdays, index].sort(),
                    })
                  }
                  className={cx(
                    'h-10 w-12 rounded-full border text-[13px] font-medium transition-colors',
                    active
                      ? 'border-transparent bg-green-deep text-white'
                      : 'border-border bg-white text-muted hover:text-ink',
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <Divider />

        <div className="flex flex-col gap-3">
          <h3 className="text-[14px] font-medium text-ink">Dados</h3>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => void download()}>
              <Download size={15} aria-hidden="true" /> Exportar JSON
            </Button>
            <Button size="sm" onClick={() => fileRef.current?.click()}>
              <Upload size={15} aria-hidden="true" /> Importar JSON
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void onFile(file);
                e.target.value = '';
              }}
            />
            {state.settings.demoMode ? (
              <Button size="sm" onClick={disableDemo}>
                Sair da demonstração
              </Button>
            ) : (
              <Button size="sm" onClick={() => { enableDemo(); toast('Modo demonstração ligado.'); }}>
                <Play size={15} aria-hidden="true" /> Ver demonstração
              </Button>
            )}
          </div>

          {preview ? (
            preview.ok ? (
              <div className="rounded-[14px] border border-border-soft bg-white p-4">
                <p className="text-[13px] font-medium text-ink">Arquivo válido. Será importado:</p>
                <ul className="mt-2 space-y-1 text-[13px] text-muted">
                  {Object.entries(preview.summary).map(([label, count]) => (
                    <li key={label}>
                      <span className="tabular">{count}</span> {label}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[12px] text-muted">
                  O estado atual será salvo como backup antes de ser substituído.
                </p>
                <div className="mt-4 flex gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      replaceState(preview.state);
                      setPreview(null);
                      toast('Dados importados.');
                    }}
                  >
                    Confirmar importação
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setPreview(null)}>
                    Cancelar
                  </Button>
                </div>
              </div>
            ) : (
              <NoticeBar>
                Não foi possível importar: {preview.error}
              </NoticeBar>
            )
          ) : null}
        </div>

        <Divider />

        <div className="flex flex-col gap-3">
          <h3 className="text-[14px] font-medium text-ink">Zona de risco</h3>
          {confirmReset ? (
            <NoticeBar
              action={
                <span className="flex gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      resetAll();
                      setConfirmReset(false);
                      toast('Dados apagados. Um backup foi mantido no navegador.');
                    }}
                  >
                    Apagar tudo
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setConfirmReset(false)}>
                    Cancelar
                  </Button>
                </span>
              }
            >
              Isto apaga progresso, sessões, planejamento e notas deste navegador.
            </NoticeBar>
          ) : (
            <Button size="sm" variant="ghost" className="self-start" onClick={() => setConfirmReset(true)}>
              <RotateCcw size={15} aria-hidden="true" /> Apagar todos os meus dados
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}

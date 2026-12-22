/**
 * Datas sempre no fuso configurado pela usuária (padrão America/Fortaleza).
 *
 * A chave de dia é uma string YYYY-MM-DD calculada no fuso escolhido, não em
 * UTC: é ela que define "dias de estudo" e o plano de hoje.
 */

export const DEFAULT_TIMEZONE = 'America/Fortaleza';

/** YYYY-MM-DD no fuso informado. */
export function dateKey(date: Date, timezone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  }
}

export function todayKey(timezone: string): string {
  return dateKey(new Date(), timezone);
}

/** Meia-noite local da chave, como Date. Útil para aritmética de dias. */
export function keyToDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function addDays(key: string, days: number): string {
  const d = keyToDate(key);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function diffDays(from: string, to: string): number {
  const ms = keyToDate(to).getTime() - keyToDate(from).getTime();
  return Math.round(ms / 86_400_000);
}

/** 0 = domingo. */
export function weekdayOf(key: string): number {
  return keyToDate(key).getDay();
}

/**
 * "Terça-feira, 24 de novembro"
 *
 * A chave já é uma data de calendário no fuso da usuária, então formatá-la não
 * recebe fuso nenhum: `keyToDate` a materializa na meia-noite local e o Intl a
 * lê nesse mesmo fuso. Passar `timeZone` aqui reintroduz a conversão e, em
 * qualquer fuso a oeste de Greenwich, exibe o dia anterior.
 */
export function formatLongDate(key: string): string {
  const formatted = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(keyToDate(key));
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

/** "24 de nov." */
export function formatShortDate(key: string): string {
  const d = keyToDate(key);
  return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' }).format(d);
}

export function formatMonthYear(key: string): string {
  const d = keyToDate(key);
  const s = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Hora local (0–23) no fuso informado. */
export function hourIn(timezone: string): number {
  try {
    const s = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      hour12: false,
    }).format(new Date());
    return Number(s);
  } catch {
    return new Date().getHours();
  }
}

export function greetingFor(timezone: string): string {
  const h = hourIn(timezone);
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

/**
 * Turno do momento, nos mesmos cortes da saudação: antes do meio-dia é manhã,
 * antes das 18h é tarde, depois disso é noite.
 */
export function currentTurn(timezone: string): 'manha' | 'tarde' | 'noite' {
  const h = hourIn(timezone);
  if (h < 12) return 'manha';
  if (h < 18) return 'tarde';
  return 'noite';
}

/** Segunda-feira da semana da chave. */
export function startOfWeek(key: string): string {
  const wd = weekdayOf(key);
  const back = wd === 0 ? 6 : wd - 1;
  return addDays(key, -back);
}

export function formatMinutes(total: number): string {
  if (total <= 0) return '0h';
  const h = Math.floor(total / 60);
  const m = Math.round(total % 60);
  if (h === 0) return `${m}min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

/** Compacto para tabelas: 6h 30m. */
export function formatMinutesShort(total: number): string {
  if (total <= 0) return '—';
  const h = Math.floor(total / 60);
  const m = Math.round(total % 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const WEEKDAY_FULL = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

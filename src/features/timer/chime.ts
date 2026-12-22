/**
 * O sininho do Focus Time, sintetizado: nenhum arquivo para baixar.
 *
 * O navegador só libera som depois de um gesto. Por isso o contexto nasce no
 * primeiro toque ou tecla, e fica pronto para tocar minutos depois, sozinho.
 */

let context: AudioContext | null = null;

function wake() {
  try {
    context ??= new AudioContext();
    if (context.state !== 'running') void context.resume().catch(() => {});
  } catch {
    // Sem áudio disponível: o aviso na tela continua valendo.
  }
}

/** Prepara o som no primeiro gesto. Devolve a limpeza. */
export function primeChime(): () => void {
  window.addEventListener('pointerdown', wake, true);
  window.addEventListener('keydown', wake, true);
  return () => {
    window.removeEventListener('pointerdown', wake, true);
    window.removeEventListener('keydown', wake, true);
  };
}

/** Parciais harmônicas e baixas: as de um sino de metal soavam estridentes. Frequência relativa, volume e duração em segundos. */
const PARTIALS = [
  [1, 0.11, 2.8],
  [2, 0.022, 1.6],
  [3, 0.006, 0.8],
] as const;

export function playChime() {
  wake();
  // Sem gesto ainda (página recém-aberta) o som ficaria preso e tocaria fora de hora.
  if (!context || context.state !== 'running') return;
  const now = context.currentTime + 0.03;
  [
    [523.25, 0],
    [659.25, 0.45],
  ].forEach(([note, delay]) => {
    for (const [ratio, volume, length] of PARTIALS) {
      const start = now + delay!;
      const osc = context!.createOscillator();
      const gain = context!.createGain();
      osc.frequency.value = note! * ratio;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      osc.connect(gain).connect(context!.destination);
      osc.start(start);
      osc.stop(start + length);
    }
  });
}

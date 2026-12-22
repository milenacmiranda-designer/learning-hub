/**
 * Alarme pontual mesmo com a aba escondida.
 *
 * Em segundo plano o navegador chega a acordar os timers da página só uma vez
 * por minuto; os de um worker ele deixa em paz. Se o worker não puder nascer,
 * vale o timer comum.
 */
export function setAlarm(delayMs: number, onRing: () => void): () => void {
  const delay = Math.max(0, delayMs);
  try {
    const url = URL.createObjectURL(
      new Blob(['onmessage=e=>setTimeout(()=>postMessage(0),e.data)'], { type: 'text/javascript' }),
    );
    const worker = new Worker(url);
    let fallback = 0;
    worker.onmessage = onRing;
    worker.onerror = () => {
      fallback = window.setTimeout(onRing, delay);
    };
    worker.postMessage(delay);
    return () => {
      worker.terminate();
      window.clearTimeout(fallback);
      URL.revokeObjectURL(url);
    };
  } catch {
    const id = window.setTimeout(onRing, delay);
    return () => window.clearTimeout(id);
  }
}

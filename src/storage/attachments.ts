/**
 * Prints anexados às notas.
 *
 * Os bytes ficam no IndexedDB, não no localStorage. Não é preferência de
 * estilo: o localStorage guarda strings e costuma parar em ~5 MB para a
 * origem inteira. Uma única captura de tela em PNG, convertida para base64,
 * passa de 1 MB — dois ou três prints estourariam a cota e derrubariam junto
 * o estado com todo o progresso, que vive na mesma caixa.
 *
 * O descritivo de cada anexo (nome, tamanho, dimensões) continua no estado
 * normal, versionado e exportável. Aqui ficam só os binários.
 */

const DB_NAME = 'learning-hub';
const DB_VERSION = 1;
const STORE = 'attachments';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const request = run(tx.objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        tx.oncomplete = () => db.close();
      }),
  );
}

export function putBlob(id: string, blob: Blob): Promise<void> {
  return withStore('readwrite', (store) => store.put(blob, id) as IDBRequest<unknown>).then(
    () => undefined,
  );
}

export function getBlob(id: string): Promise<Blob | undefined> {
  return withStore<Blob | undefined>('readonly', (store) => store.get(id));
}

export function deleteBlob(id: string): Promise<void> {
  return withStore('readwrite', (store) => store.delete(id) as IDBRequest<unknown>).then(
    () => undefined,
  );
}

export function listBlobIds(): Promise<string[]> {
  return withStore<IDBValidKey[]>('readonly', (store) => store.getAllKeys()).then((keys) =>
    keys.map(String),
  );
}

/**
 * Apaga binários que nenhuma nota referencia mais.
 *
 * Remover um anexo tira o descritivo do estado na hora; o binário é varrido
 * depois. Se a varredura falhar, sobra lixo invisível — nunca um anexo que
 * aparece na tela sem imagem por trás.
 */
export async function collectGarbage(usedIds: string[]): Promise<number> {
  const used = new Set(usedIds);
  const all = await listBlobIds();
  const orphans = all.filter((id) => !used.has(id));
  await Promise.all(orphans.map((id) => deleteBlob(id)));
  return orphans.length;
}

/* --------------------------------------------------------------------------
   Preparo da imagem
   -------------------------------------------------------------------------- */

export const MAX_SIDE = 2000;
export const QUALITY = 0.82;

/** Dimensão de destino: só encolhe, nunca amplia, e preserva a proporção. */
export function targetSize(
  width: number,
  height: number,
  maxSide = MAX_SIDE,
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxSide) return { width, height };
  const scale = maxSide / longest;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export interface PreparedImage {
  blob: Blob;
  mime: string;
  width: number;
  height: number;
}

/**
 * Reduz e recomprime a imagem antes de guardar. Uma captura de tela de
 * 3840×2160 em PNG chega perto de 6 MB; depois disso costuma ficar em algumas
 * centenas de KB, sem diferença visível na leitura de um print.
 */
export function prepareImage(file: Blob): Promise<PreparedImage> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const { width, height } = targetSize(img.naturalWidth, img.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas indisponível neste navegador.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(url);
          if (!blob) {
            reject(new Error('Não foi possível processar a imagem.'));
            return;
          }
          resolve({ blob, mime: blob.type || 'image/webp', width, height });
        },
        'image/webp',
        QUALITY,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('O arquivo não é uma imagem que este navegador saiba abrir.'));
    };
    img.src = url;
  });
}

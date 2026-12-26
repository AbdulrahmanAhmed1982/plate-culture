/**
 * Plate photos. Every picture is redrawn in the browser before it is kept: that shrinks it and removes hidden
 * details such as the GPS position. Photos live in IndexedDB (localStorage is far too small), keyed by the
 * listing or submission id. With a backend, replace save/load with an upload call.
 */
export const MAX_PHOTOS = 4;
export const MAX_FILE_MB = 12;
const EDGE = 1400;
const DB_NAME = 'pc.photos', STORE = 'photos';

export type PhotoError = 'type' | 'size' | 'read';

export async function preparePhoto(file: File): Promise<{ data: string } | { error: PhotoError }> {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type)) return { error: 'type' };
  if (file.size > MAX_FILE_MB * 1024 * 1024) return { error: 'size' };
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, EDGE / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas');
    cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(bmp, 0, 0, cv.width, cv.height);
    bmp.close();
    return { data: cv.toDataURL('image/jpeg', 0.8) };
  } catch { return { error: 'read' }; }
}

function open(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
async function run<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((ok, no) => {
      const tx = db.transaction(STORE, mode);
      const r = act(tx.objectStore(STORE));
      tx.oncomplete = () => ok(r.result);
      tx.onerror = tx.onabort = () => no(tx.error);
    });
  } finally { db.close(); }
}
const supported = () => typeof indexedDB !== 'undefined';

/** false = could not be kept (storage full or blocked); the caller tells the person. */
export async function savePhotos(id: string, photos: string[]): Promise<boolean> {
  if (!supported()) return photos.length === 0;
  try {
    if (photos.length) await run('readwrite', (s) => s.put(photos, id));
    else await run('readwrite', (s) => s.delete(id));
    return true;
  } catch { return false; }
}
export async function loadPhotos(id: string): Promise<string[]> {
  if (!supported()) return [];
  try { return ((await run('readonly', (s) => s.get(id))) as string[] | undefined) ?? []; } catch { return []; }
}
export async function deletePhotos(id: string) { await savePhotos(id, []); }
export async function clearPhotos(prefixTest: (id: string) => boolean) {
  if (!supported()) return;
  try {
    const keys = (await run('readonly', (s) => s.getAllKeys())) as string[];
    for (const k of keys) if (prefixTest(k)) await deletePhotos(k);
  } catch { /* nothing stored */ }
}

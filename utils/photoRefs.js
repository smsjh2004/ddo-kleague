// How a photo is written down. The database stores "storage:<path>" for files in
// the private `photos` bucket; the app works with short-lived signed URLs, which
// are turned back into refs before anything is written.
//
// Paths are <userId>/logs/<logId>/<file>, <userId>/goods/<goodsId>/<file> and
// <userId>/avatar/<file>. The storage policies depend on that layout.

export const PHOTO_BUCKET = 'photos';
const PREFIX = 'storage:';
const SIGNED = new RegExp(`/storage/v1/object/sign/${PHOTO_BUCKET}/([^?]+)\\?`);

export const isLocalUri = (value) => typeof value === 'string' && /^(file|content):/.test(value);
export const isRef = (value) => typeof value === 'string' && value.startsWith(PREFIX);
// iOS gives the app folder a new path on every update, so a saved path to a kept
// photo goes stale while the file itself is still there.
export function currentLocalUri(uri, documentDirectory) {
  const kept = isLocalUri(uri) && uri.match(/\/Documents\/(photos\/[^/]+)$/);
  return kept && documentDirectory ? documentDirectory + kept[1] : uri;
}
const refPath = (ref) => ref.slice(PREFIX.length);
export const makeRef = (path) => PREFIX + path;

export function toStored(value) {
  const match = typeof value === 'string' && value.match(SIGNED);
  return match ? makeRef(decodeURIComponent(match[1])) : value;
}

export function fileName(uri) {
  const last = decodeURIComponent(uri.split('?')[0]).split('/').pop() || 'photo';
  const stem = last.replace(/\.[a-z0-9]+$/i, '').replace(/[^A-Za-z0-9_-]/g, '').slice(-60);
  return `${stem || 'photo'}.jpg`;
}

// Replaces every ref found anywhere in a server response with a signed URL.
// sign(paths) resolves to { path: url }. Refs it cannot sign are left alone.
export async function signDeep(data, sign) {
  const paths = new Set();
  const walk = (value, visit) => {
    if (isRef(value)) return visit(value);
    if (Array.isArray(value)) return value.map((item) => walk(item, visit));
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, walk(item, visit)]));
    }
    return value;
  };
  walk(data, (ref) => { paths.add(refPath(ref)); return ref; });
  if (paths.size === 0) return data;
  const urls = await sign([...paths]).catch(() => ({}));
  return walk(data, (ref) => urls[refPath(ref)] || ref);
}

// Uploads each local file and returns the values to store, in the same order.
// A file that fails keeps its local URI so the rest can still be saved, and the
// first failure is returned for the caller to retry. upload() resolves to null
// when the file is not on this device; that value is left untouched.
export async function storeAll(values, upload) {
  let error = null;
  const stored = [];
  for (const value of values) {
    if (!isLocalUri(value)) {
      stored.push(toStored(value));
      continue;
    }
    try {
      stored.push((await upload(value)) || value);
    } catch (e) {
      error = error || e;
      stored.push(value);
    }
  }
  return { stored, error };
}

// Diaries from before several photos were allowed have only `photo`.
export const photosOf = (log) => (log.photos?.length > 0 ? log.photos : (log.photo ? [log.photo] : []));

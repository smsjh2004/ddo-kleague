// Device side of photo storage: keeping picked files, shrinking, uploading.
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import { supabase } from './supabaseClient';
import { storage } from './storage';
import { PHOTO_BUCKET, currentLocalUri, fileName, isLocalUri, makeRef, signDeep } from './photoRefs';

const MAX_WIDTH = 1600;
const SIGNED_SECONDS = 7 * 24 * 60 * 60;

// The picker hands out cache files, which Android may delete before an offline
// upload gets its turn. Copy them somewhere that lasts.
export async function keepLocalCopy(picked) {
  const uri = currentLocalUri(picked, FileSystem.documentDirectory);
  if (Platform.OS === 'web' || !isLocalUri(uri) || uri.startsWith(FileSystem.documentDirectory)) return uri;
  try {
    const dir = `${FileSystem.documentDirectory}photos/`;
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    // A unique prefix: two picked files may share a name (IMG_0001.jpg).
    const target = `${dir}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}_${fileName(uri)}`;
    await FileSystem.copyAsync({ from: uri, to: target });
    return target;
  } catch (e) {
    console.warn('[photos] 사진 복사 실패:', e.message);
    return uri;
  }
}

// Diaries saved before uploads existed still point at files on a device. True
// only on the device that actually has one of them.
export async function hasLocalPhoto(...values) {
  if (Platform.OS === 'web') return false;
  for (const uri of values.flat().filter(isLocalUri)) {
    const info = await FileSystem.getInfoAsync(currentLocalUri(uri, FileSystem.documentDirectory)).catch(() => null);
    if (info?.exists) return true;
  }
  return false;
}

// Storage errors carry an HTTP status. A refusal (bucket missing, policy, bad
// file) must not stall every other write, so mark it like a rejected row.
function asWriteError(error) {
  const status = Number(error.statusCode || error.status);
  const wrapped = new Error(`사진 업로드 실패: ${error.message}`);
  wrapped.code = status >= 400 && status < 500 ? '42501' : '';
  return wrapped;
}

// Resolves to a storage ref, or null when the file is not on this device.
export async function uploadPhoto(folder, saved) {
  if (Platform.OS === 'web') return null;
  const uri = currentLocalUri(saved, FileSystem.documentDirectory);
  const info = await FileSystem.getInfoAsync(uri).catch(() => ({ exists: false }));
  if (uri.startsWith('file:') && !info.exists) return null;

  const jpeg = { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true };
  let image = await ImageManipulator.manipulateAsync(uri, [], jpeg);
  if (image.width > MAX_WIDTH) {
    image = await ImageManipulator.manipulateAsync(image.uri, [{ resize: { width: MAX_WIDTH } }], jpeg);
  }

  const path = `${folder}/${fileName(uri)}`;
  // Raw bytes: storage-js calls FormData.has(), which React Native lacks.
  const bytes = Uint8Array.from(atob(image.base64), (c) => c.charCodeAt(0));
  const { error } = await supabase.storage.from(PHOTO_BUCKET)
    .upload(path, bytes.buffer, { upsert: true, contentType: 'image/jpeg' });
  if (error) throw asWriteError(error);
  return makeRef(path);
}

// Lists in pages of 100 (the storage maximum) so big folders empty fully.
export async function removeFolder(folder) {
  const files = supabase.storage.from(PHOTO_BUCKET);
  const entries = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await files.list(folder, { limit: 100, offset });
    if (error) throw asWriteError(error);
    entries.push(...(data || []));
    if (!data || data.length < 100) break;
  }
  const paths = entries.filter((entry) => entry.id).map((entry) => `${folder}/${entry.name}`);
  for (let i = 0; i < paths.length; i += 100) {
    const removed = await files.remove(paths.slice(i, i + 100));
    if (removed.error) throw asWriteError(removed.error);
  }
  // Entries without an id are subfolders.
  for (const entry of entries.filter((item) => !item.id)) await removeFolder(`${folder}/${entry.name}`);
}

// A new signed URL is a new image to the image cache, so the same photo would
// download again on every launch. Reuse a URL until a day before it expires.
const URL_CACHE_KEY = 'kleague_signed_urls';
const REUSE_MS = (SIGNED_SECONDS - 24 * 60 * 60) * 1000;
let urlCache = null;

async function loadUrlCache() {
  if (!urlCache) {
    const stored = await storage.getItem(URL_CACHE_KEY, {});
    urlCache = stored && typeof stored === 'object' ? stored : {};
  }
  return urlCache;
}

export const signPhotos = (data) => signDeep(data, async (paths) => {
  const cache = await loadUrlCache();
  const now = Date.now();
  const fresh = paths.filter((path) => !(cache[path] && now - cache[path].at < REUSE_MS));
  if (fresh.length > 0) {
    const { data: signed, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(fresh, SIGNED_SECONDS);
    if (error) throw error;
    signed.filter((row) => row.signedUrl).forEach((row) => { cache[row.path] = { url: row.signedUrl, at: now }; });
    // Drop expired entries so the cache does not grow forever.
    Object.keys(cache).forEach((path) => { if (now - cache[path].at >= REUSE_MS) delete cache[path]; });
    void storage.setItem(URL_CACHE_KEY, cache);
  }
  return Object.fromEntries(paths.filter((path) => cache[path]).map((path) => [path, cache[path].url]));
});

export const clearSignedUrls = () => {
  urlCache = {};
  return storage.removeItem(URL_CACHE_KEY);
};

// Device side of photo storage: keeping picked files, shrinking, uploading.
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import { supabase } from './supabaseClient';
import { PHOTO_BUCKET, fileName, isLocalUri, makeRef, signDeep } from './photoRefs';

const MAX_WIDTH = 1600;
const SIGNED_SECONDS = 7 * 24 * 60 * 60;

// The picker hands out cache files, which Android may delete before an offline
// upload gets its turn. Copy them somewhere that lasts.
export async function keepLocalCopy(uri) {
  if (Platform.OS === 'web' || !isLocalUri(uri) || uri.startsWith(FileSystem.documentDirectory)) return uri;
  try {
    const dir = `${FileSystem.documentDirectory}photos/`;
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    const target = dir + fileName(uri);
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
    const info = await FileSystem.getInfoAsync(uri).catch(() => null);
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
export async function uploadPhoto(folder, uri) {
  if (Platform.OS === 'web') return null;
  const info = await FileSystem.getInfoAsync(uri).catch(() => ({ exists: false }));
  if (uri.startsWith('file:') && !info.exists) return null;

  let image = await ImageManipulator.manipulateAsync(uri, [], { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG });
  if (image.width > MAX_WIDTH) {
    image = await ImageManipulator.manipulateAsync(image.uri, [{ resize: { width: MAX_WIDTH } }], { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG });
  }

  const path = `${folder}/${fileName(uri)}`;
  const body = new FormData();
  body.append('', { uri: image.uri, name: fileName(uri), type: 'image/jpeg' });
  const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, body, { upsert: true });
  if (error) throw asWriteError(error);
  return makeRef(path);
}

export async function removeFolder(folder) {
  const files = supabase.storage.from(PHOTO_BUCKET);
  const { data, error } = await files.list(folder, { limit: 100 });
  if (error) throw asWriteError(error);
  const paths = (data || []).filter((entry) => entry.id).map((entry) => `${folder}/${entry.name}`);
  if (paths.length > 0) {
    const removed = await files.remove(paths);
    if (removed.error) throw asWriteError(removed.error);
  }
  // Entries without an id are subfolders.
  for (const entry of (data || []).filter((item) => !item.id)) await removeFolder(`${folder}/${entry.name}`);
}

export const signPhotos = (data) => signDeep(data, async (paths) => {
  const { data: signed, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(paths, SIGNED_SECONDS);
  if (error) throw error;
  return Object.fromEntries(signed.filter((row) => row.signedUrl).map((row) => [row.path, row.signedUrl]));
});

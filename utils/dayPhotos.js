// Photos taken on the day of a game, straight from the phone's library.
import { Platform } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import * as MediaLibrary from 'expo-media-library/legacy';
import { dayRange } from './date';

const MAX_WIDTH = 1600;

// 'all', 'ask' (not asked yet) or 'none'.
async function access(ask) {
  let state = await MediaLibrary.getPermissionsAsync(false, ['photo']);
  // Asked once. Asking again would put a question before every photo.
  if (state.status === 'undetermined') {
    if (!ask) return 'ask';
    state = await MediaLibrary.requestPermissionsAsync(false, ['photo']);
  }
  return state.granted && state.accessPrivileges !== 'limited' ? 'all' : 'none';
}

const query = (day, first) => {
  const { start, end } = dayRange(day);
  return MediaLibrary.getAssetsAsync({
    mediaType: MediaLibrary.MediaType.photo,
    createdAfter: start - 1,
    createdBefore: end,
    sortBy: [[MediaLibrary.SortBy.creationTime, true]],
    first,
  });
};

// Whether the photos can be read, without asking the fan.
export async function photoAccess() {
  if (Platform.OS === 'web') return 'none';
  return access(false).catch(() => 'none');
}

// How many photos each of these days has, as { day: count }. Null when the
// library cannot be read.
export async function photoCounts(days) {
  if (Platform.OS === 'web') return null;
  try {
    if (await access(true) !== 'all') return null;
    const counts = {};
    // A few at a time, so a long season does not flood the library.
    for (let i = 0; i < days.length; i += 6) {
      const part = days.slice(i, i + 6);
      const pages = await Promise.all(part.map((day) => query(day, 1)));
      part.forEach((day, n) => { counts[day] = pages[n].totalCount; });
    }
    return counts;
  } catch (e) {
    console.warn('[photos] 사진 수 읽기 실패:', e.message);
    return null;
  }
}

// Null when the library cannot be read in full: not allowed, only some photos
// allowed, the web, or a build without the permission. The phone's own picker
// serves those.
export async function photosOfDay(day) {
  if (Platform.OS === 'web') return null;
  try {
    if (await access(true) !== 'all') return null;
    return (await query(day, 500)).assets;
  } catch (e) {
    console.warn('[photos] 날짜별 사진 읽기 실패:', e.message);
    return null;
  }
}

// A small copy for the diary, like the one the picker hands out. Copying also
// drops where the photo was taken.
export async function copyOfPhoto(asset) {
  // iOS keeps the file behind an id, and may have to fetch it from iCloud.
  const uri = Platform.OS === 'ios' ? (await MediaLibrary.getAssetInfoAsync(asset)).localUri : asset.uri;
  const resize = asset.width > MAX_WIDTH ? [{ resize: { width: MAX_WIDTH } }] : [];
  const copy = await ImageManipulator.manipulateAsync(uri, resize, { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG });
  return copy.uri;
}

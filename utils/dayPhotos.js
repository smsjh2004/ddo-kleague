// Photos taken on the day of a game, straight from the phone's library.
import { Platform } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import * as MediaLibrary from 'expo-media-library/legacy';
import { dayRange } from './date';

const MAX_WIDTH = 1600;

// Null when the library cannot be read in full: not allowed, only some photos
// allowed, the web, or a build without the permission. The phone's own picker
// serves those.
export async function photosOfDay(day) {
  if (Platform.OS === 'web') return null;
  try {
    let access = await MediaLibrary.getPermissionsAsync(false, ['photo']);
    // Asked once. Asking again would put a question before every photo.
    if (access.status === 'undetermined') access = await MediaLibrary.requestPermissionsAsync(false, ['photo']);
    if (!access.granted || access.accessPrivileges === 'limited') return null;
    const { start, end } = dayRange(day);
    const { assets } = await MediaLibrary.getAssetsAsync({
      mediaType: MediaLibrary.MediaType.photo,
      createdAfter: start - 1,
      createdBefore: end,
      sortBy: [[MediaLibrary.SortBy.creationTime, true]],
      first: 500,
    });
    return assets;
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

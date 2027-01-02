// What changed in the installed version, told once after the phone updated.
// The news is the newest notice marked `update` in the copy of docs/notices.json
// inside the app, so it always matches the code that is running.
const SEEN_KEY = 'kleague_update_news';

const newestUpdate = (bundled) => bundled.find((n) => n.update);

// On a signed-out phone the app is new to its user: nothing was updated.
export async function skipUpdateNews(bundled, store) {
  const news = newestUpdate(bundled);
  if (news) await store.setItem(SEEN_KEY, news.id);
}

// Answers whether the dialog was shown.
export async function tellUpdateNews(bundled, store, showAlert, openNotices) {
  const news = newestUpdate(bundled);
  if (!news || (await store.getItem(SEEN_KEY, '')) === news.id) return false;
  await store.setItem(SEEN_KEY, news.id);
  showAlert('앱이 업데이트됐어요', '', [
    { text: '공지사항 보기', onPress: openNotices },
    { text: '확인' },
  ]);
  return true;
}

// The web copy can already list an update this phone has not installed.
export const installedNotices = (list, bundled) => list.filter((n) => !n.update || bundled.some((b) => b.id === n.id));

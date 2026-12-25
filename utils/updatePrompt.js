// When to ask a fan to update from the store: at once for a version they have
// not been asked about, then every three days while it stays uninstalled.
const ASK_KEY = 'kleague_update_asked'; // { version, at }
const ASK_AGAIN_MS = 3 * 24 * 60 * 60 * 1000;

export async function promptUpdate({ newVersion, storage, showAlert, openStore, now = Date.now() }) {
  const version = await newVersion();
  if (!version) return;
  const asked = await storage.getItem(ASK_KEY, null);
  if (asked?.version === version && now - asked.at < ASK_AGAIN_MS) return;
  await storage.setItem(ASK_KEY, { version, at: now });
  showAlert('새 버전이 나왔어요', '업데이트하고 새 기능을 써 보세요.', [
    { text: '나중에', style: 'cancel' },
    { text: '업데이트', onPress: openStore },
  ]);
}

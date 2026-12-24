// Why a server call failed, in words a fan can act on. `code` is shown small
// under the text so a report says which case it was.
const CASES = {
  offline: { title: '인터넷 연결이 끊겼어요', body: '연결을 확인하고 다시 시도해 주세요.' },
  timeout: { title: '서버 응답이 늦어지고 있어요', body: '잠시 후 다시 시도해 주세요.' },
  login: { title: '로그인이 풀렸어요', body: '로그아웃한 뒤 다시 로그인해 주세요.' },
  denied: { title: '요청할 수 없는 상태예요', body: '화면을 새로 열어 확인해 주세요.' },
  server: { title: '서버에 문제가 생겼어요', body: '잠시 후 다시 시도해 주세요.' },
};

function kindOf(error) {
  const code = String(error?.code || '');
  const message = String(error?.message || error || '');
  if (code === 'TIMEOUT' || /지연|timed? ?out|abort/i.test(message)) return 'timeout';
  if (/network|failed to fetch|fetch failed|internet/i.test(message)) return 'offline';
  if (/^PGRST30[0-3]$/.test(code) || error?.status === 401 || /jwt/i.test(message)) return 'login';
  if (code === '42501') return 'denied';
  return 'server';
}

export function describeError(error) {
  const kind = kindOf(error);
  const code = { offline: 'NETWORK', timeout: 'TIMEOUT' }[kind] || String(error?.code || error?.status || 'UNKNOWN');
  return { kind, code, ...CASES[kind] };
}

// For showAlert(title, message).
export function errorAlert(error) {
  const { title, body, code } = describeError(error);
  return [title, `${body}\n오류 코드 ${code}`];
}

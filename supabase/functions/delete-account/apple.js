// Apple asks apps to revoke their Sign in with Apple tokens when an account is
// deleted. The app sends the one-time code Apple gives when the user confirms;
// it is exchanged for a refresh token, and that token is revoked.
//
// Secrets (Supabase > Edge Functions > Secrets, never in this repository):
//   APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY (the whole .p8 file)
const APPLE = 'https://appleid.apple.com';
const LIMIT_MS = 4000;

const base64Url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const encode = (value) => base64Url(new TextEncoder().encode(JSON.stringify(value)));

// The short-lived ES256 token Apple takes in place of a client password.
export async function clientSecret({ teamId, keyId, privateKey, clientId }, now = Date.now()) {
  // A key pasted on one line may carry "\n" as two characters.
  const pem = privateKey.replace(/\\n/g, '\n').replace(/-----[^-]+-----/g, '').replace(/\s/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const iat = Math.floor(now / 1000);
  const body = `${encode({ alg: 'ES256', kid: keyId })}.${encode({ iss: teamId, iat, exp: iat + 300, aud: APPLE, sub: clientId })}`;
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(body));
  return `${body}.${base64Url(signature)}`;
}

// Throws when Apple refuses or does not answer; the message holds no tokens.
export async function revokeApple(code, config, fetchImpl = fetch) {
  const secret = await clientSecret(config);
  const post = async (path, fields) => {
    const response = await fetchImpl(`${APPLE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: config.clientId, client_secret: secret, ...fields }),
      signal: AbortSignal.timeout(LIMIT_MS),
    });
    if (!response.ok) throw new Error(`Apple ${path} answered ${response.status}`);
    return response;
  };
  const { refresh_token: token } = await (await post('/auth/token', { grant_type: 'authorization_code', code })).json();
  if (!token) throw new Error('Apple gave no refresh token');
  await post('/auth/revoke', { token, token_type_hint: 'refresh_token' });
}

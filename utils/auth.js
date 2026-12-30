import { AppState, Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { supabase, resetAuthClient } from './supabaseClient';
import { withTimeout } from './async';
import { SITE_URL } from '../constants/site';
import { createCallbackConsumer, waitForNativeRedirect } from './oauthFlow';
import { askApple } from './appleAuth';

WebBrowser.maybeCompleteAuthSession();

const NATIVE_REDIRECT_URL = 'kleaguediary://auth-callback';
const BRIDGE_REDIRECT_URL = `${SITE_URL}/auth.html`;
export { isAuthCallbackUrl } from './oauthFlow';
export const consumeAuthCallbackUrl = createCallbackConsumer(() => supabase?.auth);
let signInPromise = null;

// Kakao and Google both sign in on their own web page and come back by link.
async function openWebLogin(provider) {
  const client = supabase;
  if (!client) throw new Error('로그인 서버가 설정되지 않았어요.');
  const isWeb = Platform.OS === 'web';
  const { data, error } = await withTimeout(client.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: isWeb ? window.location.origin : BRIDGE_REDIRECT_URL,
      skipBrowserRedirect: true,
    },
  }));
  if (error) throw error;
  if (!data?.url) throw new Error('로그인 주소를 받지 못했어요. 다시 시도해 주세요.');
  if (isWeb) {
    window.location.assign(data.url);
    return null;
  }
  let callbackUrl;
  try {
    callbackUrl = await waitForNativeRedirect({
      linking: Linking,
      appState: AppState,
      openBrowser: () => WebBrowser.openAuthSessionAsync(data.url, NATIVE_REDIRECT_URL),
    });
  } finally {
    try {
      if (Platform.OS === 'ios') WebBrowser.dismissAuthSession();
      else await withTimeout(WebBrowser.dismissBrowser(), 1500);
    } catch { /* No browser left to dismiss. */ }
  }
  if (client !== supabase) throw new Error('로그인 상태가 초기화됐어요. 다시 시도해 주세요.');
  if (callbackUrl) {
    const session = await consumeAuthCallbackUrl(callbackUrl);
    if (session) return session;
  } else {
    const { data: current, error: sessionError } = await withTimeout(client.auth.getSession());
    if (sessionError) throw sessionError;
    if (current.session) return current.session;
  }
  throw new Error('로그인이 취소됐거나 끝나지 않았어요. 다시 시도해 주세요.');
}

// Resolves null when the fan closes Apple's sheet.
async function openAppleLogin() {
  const client = supabase;
  if (!client) throw new Error('로그인 서버가 설정되지 않았어요.');
  let credential;
  try {
    credential = await askApple();
  } catch (error) {
    // Apple's own message is in English.
    console.warn('[auth] apple:', error.code, error.message);
    throw new Error('Apple 로그인을 끝내지 못했어요. 다시 시도해 주세요.');
  }
  if (!credential) return null;
  if (!credential.identityToken) throw new Error('Apple 로그인을 끝내지 못했어요. 다시 시도해 주세요.');
  if (client !== supabase) throw new Error('로그인 상태가 초기화됐어요. 다시 시도해 주세요.');
  const { data, error } = await withTimeout(client.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken }));
  if (error) throw error;
  return data.session;
}

const once = (open) => {
  if (!signInPromise) signInPromise = open().finally(() => { signInPromise = null; });
  return signInPromise;
};
export const signInWithKakao = () => once(() => openWebLogin('kakao'));
export const signInWithGoogle = () => once(() => openWebLogin('google'));
export const signInWithApple = () => once(openAppleLogin);

export async function signOut() {
  if (!supabase) return;
  // Revoke this device's token when reachable. Recovery must also work offline.
  await withTimeout(supabase.auth.signOut({ scope: 'local' }), 3000).catch(() => {});
  await resetAuthClient();
}

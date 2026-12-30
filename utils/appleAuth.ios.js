import React from 'react';
import * as Apple from 'expo-apple-authentication';

export const HAS_APPLE_LOGIN = true;

// Apple's own button: it draws the logo and wording its review rules ask for.
export function AppleButton({ dark, radius, style, onPress }) {
  const { WHITE, BLACK } = Apple.AppleAuthenticationButtonStyle;
  return (
    <Apple.AppleAuthenticationButton
      buttonType={Apple.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={dark ? WHITE : BLACK}
      cornerRadius={radius}
      style={style}
      onPress={onPress}
    />
  );
}

// Opens Apple's sheet. Resolves { identityToken, authorizationCode, ... }, or
// null when the fan closes it. The real name is never asked for.
export async function askApple() {
  try {
    return await Apple.signInAsync({ requestedScopes: [Apple.AppleAuthenticationScope.EMAIL] });
  } catch (error) {
    if (error.code === 'ERR_REQUEST_CANCELED') return null;
    throw error;
  }
}

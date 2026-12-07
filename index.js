import React from 'react';
import { registerRootComponent } from 'expo';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import KeyboardSpace from './components/KeyboardSpace';
import { installGlobalErrorHandler } from './utils/reportError';
import { initCrashReporting } from './utils/crashReporting';

initCrashReporting();
installGlobalErrorHandler();

function Root() {
  return (
    <SafeAreaProvider>
      <KeyboardSpace padsBottomInset>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </KeyboardSpace>
    </SafeAreaProvider>
  );
}

registerRootComponent(Root);

import React from 'react';
import { registerRootComponent } from 'expo';

import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { installGlobalErrorHandler } from './utils/reportError';
import { initCrashReporting } from './utils/crashReporting';

initCrashReporting();
installGlobalErrorHandler();

function Root() {
  return (
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}

registerRootComponent(Root);

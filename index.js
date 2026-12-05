import React from 'react';
import { registerRootComponent } from 'expo';

import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { installGlobalErrorHandler } from './utils/reportError';

installGlobalErrorHandler();

function Root() {
  return (
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}

registerRootComponent(Root);

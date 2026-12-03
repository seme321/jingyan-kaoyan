import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/rajdhani/latin-600.css';
import '@fontsource/rajdhani/latin-700.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-600.css';
import '@fontsource/jetbrains-mono/latin-700.css';
import 'katex/dist/katex.min.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/shell.css';
import './styles/pages.css';
import './styles/companion-shared.css';
import './styles/upgrades.css';
import './styles/luminous.css';
import App from './App';
import { registerAppServiceWorker } from './utils/swUpdate';
import { initLuminousPointerTracking } from './utils/luminousPointer';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

initLuminousPointerTracking();
registerAppServiceWorker();

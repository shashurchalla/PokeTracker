import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/fonts.css';
import '../design/tokens.css';
import './styles/base.css';
import './styles/surfaces.css';
import { App } from './App';
import './styles/motion.css';
import { ErrorCatcher } from './components/ErrorPage';
import { FilesOut } from './components/FilesOut';
import { store } from './data/store';
import { showTheme } from './theme';

// React writes every crash to the browser's console, details included. The live site keeps them to itself.
const quiet = import.meta.env.PROD ? { onCaughtError: () => {}, onUncaughtError: () => {}, onRecoverableError: () => {} } : {};

const start = () =>
  createRoot(document.getElementById('root')!, quiet).render(
    <StrictMode>
      <ErrorCatcher>
        <App />
        <FilesOut />
      </ErrorCatcher>
    </StrictMode>,
  );

// Pick the theme first, so the page never flashes from one to the other.
store.getPreferences().then(({ theme }) => showTheme(theme), () => {}).finally(start);

// Opens without a connection after the first visit. Plain http can't do this, and the app works without it.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

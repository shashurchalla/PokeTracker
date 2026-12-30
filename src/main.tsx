import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/fonts.css';
import '../design/tokens.css';
import './styles/base.css';
import { App } from './App';
import { store } from './data/store';
import { showTheme } from './theme';

const start = () =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

// Pick the theme first, so the page never flashes from one to the other.
store.getPreferences().then(({ theme }) => showTheme(theme), () => {}).finally(start);

// Opens without a connection after the first visit. Plain http can't do this, and the app works without it.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

import { useEffect, useLayoutEffect, useSyncExternalStore } from 'react';
import { ButtonLink } from './components/Button';
import { OfflineNote } from './components/OfflineNote';
import { TopBar } from './components/pieces';
import { account } from './data/account';
import { hasServer } from './data/store';
import { CreditsPage } from './pages/CreditsPage';
import { CustomGamePage } from './pages/CustomGamePage';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { LoginPage } from './pages/LoginPage';
import { NewRunPage } from './pages/NewRunPage';
import { PicturePage } from './pages/PicturePage';
import { SettingsPage } from './pages/SettingsPage';
import { navigate, useAddress } from './router';
import { RunRoutes } from './tracker/RunRoutes';

export const App = hasServer ? WithAccounts : Pages;

/**
 * Everything but `/login`, `/signup` and the view links needs an account, and logging in always opens the home page.
 * What a player may do is decided by the server, not here.
 */
function WithAccounts() {
  const { parts } = useAddress();
  const loggedIn = useSyncExternalStore(account.watch, account.isLoggedIn);
  const [first] = parts;
  const isShared = first === 'view' && parts[1] !== undefined;
  const atLogin = parts.length === 1 && (first === 'login' || first === 'signup');
  const goTo = !isShared && loggedIn === atLogin ? (loggedIn ? '/' : '/login') : null;
  useLayoutEffect(() => {
    if (goTo) navigate(goTo, { replace: true });
  }, [goTo]);
  if (goTo) return null;
  if (isShared) return <SharedRunPage token={parts[1]!} parts={parts.slice(2)} />;
  if (!loggedIn) return <LoginPage isNew={first === 'signup'} />;
  return (
    <>
      <OfflineNote />
      <Pages />
    </>
  );
}

/** Open to anyone with the link, signed in or not. */
function SharedRunPage({ token, parts }: { token: string; parts: string[] }) {
  useEffect(() => {
    const tag = document.createElement('meta');
    tag.name = 'robots';
    tag.content = 'noindex';
    document.head.append(tag);
    return () => tag.remove();
  }, []);
  return <RunRoutes source={{ token }} parts={parts} />;
}

function Pages() {
  const { parts } = useAddress();
  const [first, second, ...rest] = parts;
  const more = rest.length > 0;
  if (first === undefined) return <HomePage />;
  if (first === 'run' && second !== undefined) return <RunRoutes source={{ run: second }} parts={rest} />;
  if (first === 'new' && second === undefined) return <NewRunPage />;
  if (first === 'credits' && second === undefined) return <CreditsPage />;
  if (first === 'settings' && second === undefined) return <SettingsPage />;
  if (first === 'settings' && second === 'picture' && !more) return <PicturePage />;
  if (first === 'library' && second === undefined) return <LibraryPage />;
  if (first === 'library' && !more) return <CustomGamePage key={second} id={second === 'new' ? null : second!} />;
  return (
    <div className="page page-narrow">
      <TopBar title="Page not found" back="/" />
      <main className="page-main">
        <p>There's nothing at this address.</p>
        <ButtonLink to="/">Your games</ButtonLink>
      </main>
    </div>
  );
}

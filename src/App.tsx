import { ButtonLink } from './components/Button';
import { TopBar } from './components/pieces';
import { CreditsPage } from './pages/CreditsPage';
import { CustomGamePage } from './pages/CustomGamePage';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { NewRunPage } from './pages/NewRunPage';
import { PicturePage } from './pages/PicturePage';
import { SettingsPage } from './pages/SettingsPage';
import { useAddress } from './router';
import { RunRoutes } from './tracker/RunRoutes';

export function App() {
  const { parts } = useAddress();
  const [first, second, ...rest] = parts;
  const more = rest.length > 0;
  if (first === undefined) return <HomePage />;
  if (first === 'run' && second !== undefined) return <RunRoutes id={second} parts={rest} />;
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

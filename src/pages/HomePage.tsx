import { Button } from '../components/Button';
import { store } from '../data/store';
import { useLoad } from '../data/useLoad';
import './HomePage.css';

export function HomePage() {
  const runs = useLoad(store.listRuns);
  return (
    <div className="home">
      <header className="home-header">
        <h1>Your games</h1>
      </header>
      <main className="home-main" aria-busy={runs.status === 'waiting'}>
        {runs.status === 'waiting' && (
          <p className="home-note" role="status">
            Loading your games…
          </p>
        )}
        {runs.status === 'failed' && (
          <div className="home-note" role="alert">
            <h2>Your games didn't load</h2>
            <p>{runs.message}</p>
            <Button onClick={runs.retry}>Try again</Button>
          </div>
        )}
        {runs.status === 'ready' && runs.data.length === 0 && (
          <div className="home-note">
            <h2>No games yet</h2>
            <p>Your runs will show up here.</p>
          </div>
        )}
        {runs.status === 'ready' && runs.data.length > 0 && (
          <ul className="home-runs">
            {runs.data.map(({ run }) => (
              <li key={run.id}>
                <span>{run.game_name}</span>
                <h2>{run.name}</h2>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

import { ButtonLink } from '../components/Button';
import { AttemptsPage } from './AttemptsPage';
import { GymsPage } from './GymsPage';
import { Layout } from './Layout';
import { LogPage } from './LogPage';
import { MapPage } from './MapPage';
import { PokemonPage } from './PokemonPage';
import { RunFrame, useRun } from './RunContext';
import { EditRulesPage, RulesPage } from './RulesPage';
import { StatsPage } from './StatsPage';
import { TeamPage } from './TeamPage';

function Page({ parts }: { parts: string[] }) {
  const { run, game, attempts } = useRun();
  const [page, detail] = parts;
  if (page === undefined) return <MapPage key="open" />;
  if (page === 'team') return <TeamPage />;
  if (page === 'stats') return <StatsPage />;
  if (page === 'gyms') return <GymsPage />;
  if (page === 'attempts') return <AttemptsPage />;
  if (page === 'rules') return detail === 'edit' ? <EditRulesPage /> : <RulesPage />;
  if (page === 'log') {
    const stop = game.stops.find((s) => s.id === detail && s.kind === 'location');
    if (stop) return <LogPage key={stop.id} stop={stop} />;
  }
  if (page === 'attempt') {
    const attempt = attempts.find((a) => a.attempt.id === detail && a.attempt.ended_at !== null);
    if (attempt) return <MapPage key={attempt.attempt.id} attempt={attempt} />;
  }
  if (page === 'pokemon') {
    for (const attempt of attempts) {
      const encounter = attempt.encounters.find((e) => e.id === detail && e.state !== 'missed');
      if (encounter) return <PokemonPage key={encounter.id} encounter={encounter} attempt={attempt} />;
    }
  }
  return (
    <Layout title="Page not found" section="map" back={`/run/${run.id}`}>
      <p className="muted">There's nothing at this address.</p>
      <div>
        <ButtonLink to={`/run/${run.id}`} kind="outline">
          Route map
        </ButtonLink>
      </div>
    </Layout>
  );
}

export const RunRoutes = ({ id, parts }: { id: string; parts: string[] }) => (
  <RunFrame key={id} id={id}>
    <Page parts={parts} />
  </RunFrame>
);

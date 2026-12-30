import { useState } from 'react';
import { BarList } from '../components/pieces';
import { PillGroup } from '../components/PillGroup';
import { soloStats } from '../game/stats';
import { GroupStatsPage } from './GroupStatsPage';
import { Layout } from './Layout';
import { useRun } from './RunContext';
import './StatsPage.css';

const RANGES = [
  { value: 'all', label: 'All attempts' },
  { value: 'this', label: 'This attempt' },
] as const;

export function StatsPage() {
  const { together, run } = useRun();
  // A linklock is still about links while its friends haven't joined yet, or after they left.
  return together || run.play_style === 'linklock' ? <GroupStatsPage /> : <SoloStatsPage />;
}

function SoloStatsPage() {
  const { game, attempts, open, me } = useRun();
  const [range, setRange] = useState<'all' | 'this'>('all');
  const stats = soloStats(game, range === 'all' ? attempts : [open]);
  const totals = [
    ['Caught', stats.caught],
    ['Lost', stats.lost],
    ['Missed', stats.missed],
    [range === 'all' ? 'Most badges' : 'Badges', stats.badges],
  ] as const;
  return (
    <Layout title="Stats" section="stats">
      <PillGroup label="Attempts to count" options={RANGES} value={range} onValue={setRange} />
      <dl className="totals">
        {totals.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="stat-cards">
        {range === 'all' && (
          <section className="card">
            <h2>Pokémon lost in each attempt</h2>
            <BarList bars={stats.lostByAttempt} empty="Nothing yet." />
          </section>
        )}
        <section className="card">
          <h2>{me === null ? 'Where Pokémon are lost' : 'Where you lose Pokémon'}</h2>
          <BarList bars={stats.lostByLocation} empty="Nobody has been lost." />
        </section>
      </div>
    </Layout>
  );
}

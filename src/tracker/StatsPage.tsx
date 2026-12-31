import { useState } from 'react';
import { Dial, Glass, Meter } from '../components/instruments';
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
    <Layout title="Stats" section="stats" pill={<PillGroup label="Attempts to count" options={RANGES} value={range} onValue={setRange} />}>
      <dl className="totals">
        {totals.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              <Dial value={value} />
            </dd>
          </div>
        ))}
      </dl>
      <div className="stat-cards">
        {range === 'all' && (
          <Glass title="Pokémon lost in each attempt">
            <Meter bars={stats.lostByAttempt} empty="Nothing yet." />
          </Glass>
        )}
        <Glass title={me === null ? 'Where Pokémon are lost' : 'Where you lose Pokémon'}>
          <Meter bars={stats.lostByLocation} empty="Nobody has been lost." />
        </Glass>
      </div>
    </Layout>
  );
}

// Stats for runs with more than one player: what's shared by linklocks and group runs, then what each adds.
import { useState } from 'react';
import { ButtonLink } from '../components/Button';
import { Icon } from '../components/icons';
import type { IconName } from '../components/icons';
import { Blocks, Glass } from '../components/instruments';
import { PillGroup } from '../components/PillGroup';
import { groupStats, linkRows, monName, sideBySide } from '../game/groupStats';
import type { Counts, LinkResult, SplitBar } from '../game/groupStats';
import { nameOf } from '../game/pokemon';
import { isCatch, stopName } from '../game/progress';
import type { Encounter } from '../data/store';
import { useMedia } from '../data/useMedia';
import { Layout } from './Layout';
import { PlayerTag, playerColors } from './players';
import { spotOf, useRun } from './RunContext';

const RANGES = [
  { value: 'all', label: 'All attempts' },
  { value: 'this', label: 'This attempt' },
] as const;
type Range = (typeof RANGES)[number]['value'];

const LINKS = [
  { value: 'all', label: 'All' },
  { value: 'alive', label: 'Alive' },
  { value: 'gone', label: 'Lost or missed' },
  { value: 'waiting', label: 'Waiting' },
] as const;
const RESULTS: Record<LinkResult, [label: string, icon: IconName]> = { alive: ['Alive', 'check'], lost: ['Lost', 'grave'], missed: ['Missed', 'close'], waiting: ['Waiting', 'history'] };

const Result = ({ result }: { result: LinkResult }) => (
  <span className={`tag result result-${result}`}>
    <Icon name={RESULTS[result][1]} size={15} /> {RESULTS[result][0]}
  </span>
);

/** One bar for each player, for each thing that's counted. */
function Compare({ title, groups }: { title: string; groups: [label: string, counts: Counts][] }) {
  const { players, who } = useRun();
  const most = Math.max(1, ...groups.flatMap(([, counts]) => counts));
  return (
    <Glass title={title}>
      {groups.map(([label, counts]) => (
        <div key={label} className="compare">
          <h3>{label}</h3>
          <ul className="meter">
            {players.map((p, i) => (
              <li key={p.id} style={playerColors(players, p.id)}>
                <span className="meter-label player-dot">{who(p.id)}</span>
                <Blocks parts={[{ count: counts[i]!, color: playerColors(players, p.id) }]} most={most} />
                <strong>{counts[i]}</strong>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Glass>
  );
}

/** Who's who in the colors below. */
function Legend() {
  const { players, who } = useRun();
  return (
    <ul className="legend">
      {players.map((p) => (
        <li key={p.id} className="player-dot" style={playerColors(players, p.id)}>
          {who(p.id)}
        </li>
      ))}
    </ul>
  );
}

function Split({ title, bars }: { title: string; bars: SplitBar[] }) {
  const { players, who } = useRun();
  const [picked, setPicked] = useState<string | null>(null);
  const most = Math.max(1, ...bars.map((b) => b.total));
  const shown = bars.find((b) => b.id === picked);
  const detail = (b: SplitBar) => players.flatMap((p, i) => (b.counts[i]! > 0 ? [`${who(p.id)} ${b.counts[i]}`] : [])).join(', ');
  return (
    <Glass title={title}>
      {bars.length === 0 ? (
        <p>Nobody has been lost.</p>
      ) : (
        <>
          <Legend />
          <ul className="split">
            {bars.map((b) => (
              <li key={b.id}>
                <button type="button" aria-pressed={b.id === picked} onClick={() => setPicked(b.id === picked ? null : b.id)}>
                  <span className="meter-label">{b.label}</span>
                  <Blocks parts={players.map((p, i) => ({ count: b.counts[i]!, color: playerColors(players, p.id) }))} most={most} />
                  <strong>{b.total}</strong>
                </button>
              </li>
            ))}
          </ul>
          <p role="status">{shown ? `${shown.label}: ${detail(shown)}` : 'Select a bar to see the details.'}</p>
        </>
      )}
    </Glass>
  );
}

/** What one player has at a place. */
function Theirs({ encounter: e, note }: { encounter: Encounter | null; note: boolean }) {
  if (!e) return <span className="muted">Not logged</span>;
  const state = e.state === 'released' ? 'Released' : !isCatch(e) ? 'Missed' : '';
  return (
    <>
      <strong>{state || monName(e)}</strong>
      <span className="muted">
        {e.species && (state || e.nickname) ? nameOf(e.species) : ''}
        {note && e.state === 'lost' && ' (lost)'}
      </span>
    </>
  );
}

interface Row {
  id: string;
  place: string;
  each: (Encounter | null)[];
  result?: LinkResult;
  note?: string | null;
}

/** What everyone has at each place: a table where there's room for one, and cards where there isn't. */
function Rows({ title, rows, linked }: { title: string; rows: Row[]; linked: boolean }) {
  const { players, who } = useRun();
  const roomy = useMedia('(min-width: 900px)');
  if (roomy && players.length <= 4) {
    return (
      <div className="link-table">
        <table aria-label={title}>
          <thead>
            <tr>
              <th scope="col">Location</th>
              {players.map((p) => (
                <th key={p.id} scope="col" style={playerColors(players, p.id)}>
                  <span className="player-dot">{who(p.id)}</span>
                </th>
              ))}
              {linked && <th scope="col">Result</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <th scope="row">{r.place}</th>
                {players.map((p, i) => (
                  <td key={p.id}>
                    <Theirs encounter={r.each[i] ?? null} note={!linked} />
                  </td>
                ))}
                {r.result && (
                  <td>
                    <Result result={r.result} />
                    {r.note && <span className="muted">{r.note}</span>}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return (
    <ul className="side">
      {rows.map((r) => (
        <li key={r.id}>
          <div className="side-top">
            <h3>{r.place}</h3>
            {r.result && <Result result={r.result} />}
          </div>
          <ul className="side-each">
            {players.map((p, i) => (
              <li key={p.id} style={playerColors(players, p.id)}>
                <PlayerTag id={p.id} />
                <Theirs encounter={r.each[i] ?? null} note={!linked} />
              </li>
            ))}
          </ul>
          {r.note && <p>{r.note}</p>}
        </li>
      ))}
    </ul>
  );
}

export function GroupStatsPage() {
  const { run, game, players, me, who, everyone, everyoneOpen, trackerOf } = useRun();
  const [range, setRange] = useState<Range>('all');
  const [show, setShow] = useState<(typeof LINKS)[number]['value']>('all');
  const isLinklock = run.play_style === 'linklock';
  const stats = groupStats(game, players, range === 'all' ? everyone : [everyoneOpen]);
  const now = groupStats(game, players, [everyoneOpen]);
  const links = linkRows(game, players, everyoneOpen, who);
  const shown = links.filter((l) => show === 'all' || (show === 'gone' ? l.result === 'lost' || l.result === 'missed' : l.result === show));
  const sides = sideBySide(game, players, everyoneOpen);
  const title = isLinklock ? 'Linked Pokémon, this attempt' : 'Side by side, this attempt';
  const rows: Row[] = isLinklock ? shown.map((l) => ({ ...l, id: l.stop.id, place: l.stop.name })) : sides.map((s) => ({ id: s.stop.id, place: s.stop.name, each: s.each }));
  return (
    <Layout title="Stats" section="stats" pill={<PillGroup label="Attempts to count" options={RANGES} value={range} onValue={setRange} />}>
      <ul className="player-cards">
        {players.map((p, i) => {
          const spot = spotOf({ ...everyoneOpen, positions: everyoneOpen.positions.filter((x) => x.user_id === p.id) });
          return (
            <li key={p.id}>
              <PlayerTag id={p.id} />
              <strong>{now.caught[i]} caught</strong>
              <p>{spot ? stopName(game, spot) : 'Just started'}</p>
              {p.id !== me && (
                <ButtonLink to={trackerOf(p.id)} kind="outline" small>
                  View<span className="hidden-text"> {p.display_name}'s tracker</span>
                </ButtonLink>
              )}
            </li>
          );
        })}
      </ul>
      <div className="stat-cards">
        <Compare
          title={isLinklock ? 'Who caused what' : me === null ? 'How they compare' : 'How you compare'}
          groups={[
            [isLinklock ? 'Deaths caused' : 'Pokémon lost', stats.deaths],
            ['Encounters missed', stats.missed],
            ['Rules broken', stats.broken],
          ]}
        />
        <Split title={isLinklock ? 'Where links die' : 'Where Pokémon are lost'} bars={stats.byLocation} />
      </div>
      <div className="side-head">
        <h2>{title}</h2>
        {isLinklock && links.length > 0 && <PillGroup label="Links to show" options={LINKS} value={show} onValue={setShow} />}
      </div>
      {sides.length === 0 && <p className="muted">Nothing is logged yet.</p>}
      {isLinklock && links.length > 0 && shown.length === 0 && <p className="muted">No links like that right now.</p>}
      {rows.length > 0 && <Rows title={title} rows={rows} linked={isLinklock} />}
    </Layout>
  );
}

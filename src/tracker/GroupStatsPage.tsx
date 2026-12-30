// Stats for runs with more than one player: what's shared by linklocks and group runs, then what each adds.
import { useState } from 'react';
import { ButtonLink } from '../components/Button';
import { PillGroup } from '../components/PillGroup';
import { groupStats, linkRows, monName, sideBySide } from '../game/groupStats';
import type { Counts, SplitBar } from '../game/groupStats';
import { nameOf } from '../game/pokemon';
import { isCatch, stopName } from '../game/progress';
import type { Encounter } from '../data/store';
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
const RESULTS = { alive: 'Alive', lost: 'Lost', missed: 'Missed', waiting: 'Waiting' };

/** One bar for each player, for each thing that's counted. */
function Compare({ title, groups }: { title: string; groups: [label: string, counts: Counts][] }) {
  const { players, who } = useRun();
  const most = Math.max(1, ...groups.flatMap(([, counts]) => counts));
  return (
    <section className="card compare">
      <h2>{title}</h2>
      {groups.map(([label, counts]) => (
        <div key={label}>
          <h3>{label}</h3>
          <ul>
            {players.map((p, i) => (
              <li key={p.id} style={playerColors(players, p.id)}>
                <span className="bar-label">{who(p.id)}</span>
                <span className="bar-space">
                  <span className="bar" style={{ width: `${(counts[i]! / most) * 100}%` }} />
                  <span className="bar-value">{counts[i]}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

function Split({ title, bars }: { title: string; bars: SplitBar[] }) {
  const { players, who } = useRun();
  const [picked, setPicked] = useState<string | null>(null);
  const most = Math.max(1, ...bars.map((b) => b.total));
  const shown = bars.find((b) => b.id === picked);
  const detail = (b: SplitBar) => players.flatMap((p, i) => (b.counts[i]! > 0 ? [`${who(p.id)} ${b.counts[i]}`] : [])).join(', ');
  return (
    <section className="card split">
      <h2>{title}</h2>
      {bars.length === 0 ? (
        <p className="muted">Nobody has been lost.</p>
      ) : (
        <>
          <ul className="legend">
            {players.map((p) => (
              <li key={p.id} style={playerColors(players, p.id)}>
                {who(p.id)}
              </li>
            ))}
          </ul>
          <ul>
            {bars.map((b) => (
              <li key={b.id}>
                <button type="button" aria-pressed={b.id === picked} onClick={() => setPicked(b.id === picked ? null : b.id)}>
                  <span className="bar-label">{b.label}</span>
                  <span className="bar-space">
                    <span className="split-bar" style={{ width: `${(b.total / most) * 100}%` }} aria-hidden="true">
                      {players.map((p, i) => b.counts[i]! > 0 && <span key={p.id} style={{ ...playerColors(players, p.id), flexGrow: b.counts[i] }} />)}
                    </span>
                    <span className="bar-value">{b.total}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="split-detail" role="status">
            {shown ? `${shown.label}: ${detail(shown)}` : 'Select a bar to see the details.'}
          </p>
        </>
      )}
    </section>
  );
}

function Each({ each, note }: { each: (Encounter | null)[]; note: boolean }) {
  const { players, who } = useRun();
  return (
    <ul className="side-each">
      {players.map((p, i) => {
        const e = each[i];
        const state = !e ? '' : e.state === 'released' ? 'Released' : !isCatch(e) ? 'Missed' : '';
        return (
          <li key={p.id} style={playerColors(players, p.id)}>
            <span className="hidden-text">{who(p.id)}: </span>
            {!e ? (
              <span>Not logged</span>
            ) : (
              <>
                {state || monName(e)}
                <span>
                  {e.species && (state || e.nickname) ? nameOf(e.species) : ''}
                  {note && e.state === 'lost' && ' (lost)'}
                </span>
              </>
            )}
          </li>
        );
      })}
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
  return (
    <Layout title="Stats" section="stats">
      <ul className="player-cards">
        {players.map((p, i) => {
          const spot = spotOf({ ...everyoneOpen, positions: everyoneOpen.positions.filter((x) => x.user_id === p.id) });
          return (
            <li key={p.id}>
              <PlayerTag id={p.id} />
              <strong>{now.caught[i]} caught</strong>
              <p>{spot ? stopName(game, spot) : 'Just started'}</p>
              {p.id !== me && (
                <ButtonLink to={trackerOf(p.id)} kind="quiet" small>
                  View<span className="hidden-text"> {p.display_name}'s tracker</span>
                </ButtonLink>
              )}
            </li>
          );
        })}
      </ul>
      <PillGroup label="Attempts to count" options={RANGES} value={range} onValue={setRange} />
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
      <h2>{isLinklock ? 'Linked Pokémon, this attempt' : 'Side by side, this attempt'}</h2>
      {isLinklock && links.length > 0 && <PillGroup label="Links to show" options={LINKS} value={show} onValue={setShow} />}
      {sides.length === 0 && <p className="muted">Nothing is logged yet.</p>}
      {isLinklock && links.length > 0 && shown.length === 0 && <p className="muted">No links like that right now.</p>}
      <ul className="legend">
        {players.map((p) => (
          <li key={p.id} style={playerColors(players, p.id)}>
            {who(p.id)}
          </li>
        ))}
      </ul>
      <ul className="side">
        {isLinklock
          ? shown.map((l) => (
              <li key={l.stop.id}>
                <div className="side-top">
                  <h3>{l.stop.name}</h3>
                  <span className={`tag result result-${l.result}`}>{RESULTS[l.result]}</span>
                </div>
                <Each each={l.each} note={false} />
                {l.note && <p>{l.note}</p>}
              </li>
            ))
          : sides.map((s) => (
              <li key={s.stop.id}>
                <h3>{s.stop.name}</h3>
                <Each each={s.each} note />
              </li>
            ))}
      </ul>
    </Layout>
  );
}

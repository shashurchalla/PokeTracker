import { Button } from '../components/Button';
import { Icon, ShapeIcon, TypeIcon, isPokemonType } from '../components/icons';
import { typeColors } from '../components/pieces';
import { GAMES } from '../game/games';
import type { Stop } from '../game/games';
import { badgeGyms, countBadges, gymsOf, isAlive, isLeague, leaderOf, plural } from '../game/progress';
import { Layout } from './Layout';
import { callName, gymType, useBeatGym } from './parts';
import { useRun } from './RunContext';
import './GymsPage.css';

function GymArt({ gym }: { gym: Stop }) {
  return (
    <span className="art" style={isLeague(gym) ? undefined : typeColors(gym.type)} data-league={isLeague(gym) || undefined} aria-hidden="true">
      {isPokemonType(gym.type) ? <TypeIcon type={gym.type} size={34} /> : <ShapeIcon name={isLeague(gym) ? 'trophy' : 'nut'} size={34} />}
    </span>
  );
}

const where = (gym: Stop) => gym.town ?? (leaderOf(gym) === gym.name ? undefined : gym.name);

export function GymsPage() {
  const { run, game, next, beaten, open, canEdit } = useRun();
  const { beat, unbeat, offer } = useBeatGym();
  const gyms = gymsOf(game);
  const last = gyms.filter((g) => beaten.has(g.id)).at(-1);
  const highest = open.encounters
    .filter((e) => isAlive(e) && e.level !== null)
    .reduce<(typeof open.encounters)[number] | null>((top, e) => (top === null || e.level! > top.level! ? e : top), null);
  const unchecked = run.game_data === null && GAMES.find((g) => g.id === run.game_id)?.checked === false;
  const left = next && highest ? next.cap - highest.level! : null;

  return (
    <Layout title="Gyms and caps" section="gyms">
      <div className="gyms">
        {gyms.length === 0 ? (
          <p className="dashed">This game has no gyms.</p>
        ) : (
          <section className="card gym-next" aria-label="Next up">
            {next ? (
              <>
                <div className="gym-next-top">
                  <GymArt gym={next} />
                  <div>
                    <span className="muted">Next up</span>
                    <h2>{leaderOf(next)}</h2>
                    <span className="muted">{where(next)}</span>
                  </div>
                  <span className="gym-cap gym-cap-next">
                    Cap <strong>{next.cap}</strong>
                  </span>
                </div>
                <div>
                  <p className="gym-highest">
                    <span>{highest ? `${canEdit ? 'Your highest' : 'The highest'} is ${callName(highest)}, level ${highest.level}` : 'No levels logged yet'}</span>
                    {left !== null && <span className={left < 0 ? 'gym-over' : 'muted'}>{left < 0 ? `${-left} over` : left === 0 ? 'At the cap' : `${left} to go`}</span>}
                  </p>
                  <span className="track track-gold">
                    <span className={left !== null && left < 0 ? 'track-over' : undefined} style={{ width: `${Math.min(100, ((highest?.level ?? 0) / next.cap) * 100)}%` }} />
                  </span>
                </div>
              </>
            ) : (
              <h2>Every gym is beaten</h2>
            )}
            {canEdit && <div className="button-row">
              {next && <Button onClick={() => void beat(next)}>Mark as beaten</Button>}
              <Button kind="outline" disabled={!last} onClick={() => last && void unbeat(last)}>
                Undo{last && <span className="hidden-text"> {leaderOf(last)}</span>}
              </Button>
            </div>}
          </section>
        )}
        {(unchecked || game.note) && (
          <p className="warning">
            <Icon name="alert" />
            <span>
              {unchecked && 'This route and its levels haven’t been checked against the game yet, so some may be off. '}
              {game.note}
            </span>
          </p>
        )}
        {gyms.length > 0 && (
          <>
            <div className="gyms-head">
              <h2>All gyms</h2>
              <span className="muted">
                {countBadges(game, beaten)} of {plural(badgeGyms(game).length, 'badge')}
              </span>
            </div>
            <ul className="gym-list">
              {gyms.map((gym) => {
                const won = beaten.has(gym.id);
                return (
                  <li key={gym.id} className={`gym-row${gym.id === next?.id ? ' gym-row-next' : ''}${won || gym.id === next?.id ? '' : ' gym-row-later'}`}>
                    <GymArt gym={gym} />
                    <div className="gym-row-text">
                      <strong>{leaderOf(gym)}</strong>
                      <span className="muted">{[where(gym), gymType(gym)].filter(Boolean).join(', ')}</span>
                      {won && (
                        <span className="tags">
                          <span className="tag tag-small tag-gold">
                            <Icon name="check" size={14} /> Beaten
                          </span>
                        </span>
                      )}
                    </div>
                    <span className="gym-cap">
                      Cap <strong>{gym.cap}</strong>
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
      {offer}
    </Layout>
  );
}

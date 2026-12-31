import { Button } from '../components/Button';
import { Icon } from '../components/icons';
import { CapsChart, GymBadge, Lamps, LevelBar } from '../components/instruments';
import { GAMES } from '../game/games';
import type { Stop } from '../game/games';
import { badgeGyms, countBadges, gymsOf, isAlive, leaderOf, plural } from '../game/progress';
import { Layout } from './Layout';
import { callName, gymType, useBeatGym } from './parts';
import { PlayerTag } from './players';
import { useRun } from './RunContext';
import './GymsPage.css';

const where = (gym: Stop) => gym.town ?? (leaderOf(gym) === gym.name ? undefined : gym.name);

export function GymsPage() {
  const { run, game, next, beaten, open, canEdit, players, together, everyoneOpen } = useRun();
  const { beat, unbeat, offer } = useBeatGym();
  const gyms = gymsOf(game);
  const last = gyms.filter((g) => beaten.has(g.id)).at(-1);
  const highest = open.encounters
    .filter((e) => isAlive(e) && e.level !== null)
    .reduce<(typeof open.encounters)[number] | null>((top, e) => (top === null || e.level! > top.level! ? e : top), null);
  const unchecked = run.game_data === null && GAMES.find((g) => g.id === run.game_id)?.checked === false;
  const left = next && highest ? next.cap - highest.level! : null;

  const badges = badgeGyms(game).length;
  const counted = `${countBadges(game, beaten)} of ${plural(badges, 'badge')}`;
  return (
    <Layout
      title="Gyms and caps"
      section="gyms"
      asideFrom="first"
      pill={
        badges > 0 ? (
          <span className="plate gym-lamps">
            <Lamps lit={countBadges(game, beaten)} of={badges} />
            <strong>{counted}</strong>
          </span>
        ) : undefined
      }
      aside={
        gyms.length > 0 ? (
          <section className="card gym-next" aria-label="Next up">
            {next ? (
              <>
                <div className="gym-next-top">
                  <GymBadge gym={next} />
                  <div>
                    <span className="muted">Next up</span>
                    <h2>{leaderOf(next)}</h2>
                    <span className="muted">{[where(next), gymType(next)].filter(Boolean).join(', ')}</span>
                  </div>
                </div>
                <div className="well gym-highest">
                  <p>
                    <span>{highest ? `${canEdit ? 'Your highest' : 'The highest'} is ${callName(highest)}, level ${highest.level}` : 'No levels logged yet'}</span>
                    <strong>Cap {next.cap}</strong>
                  </p>
                  <LevelBar level={highest?.level ?? 0} cap={next.cap} />
                  {left !== null && <span className={left < 0 ? 'gym-over' : undefined}>{left < 0 ? `${-left} over` : left === 0 ? 'At the cap' : `${left} to go`}</span>}
                </div>
              </>
            ) : (
              <h2>Every gym is beaten</h2>
            )}
            {canEdit && (
              <div className="button-row">
                {next && <Button onClick={() => void beat(next)}>Mark as beaten</Button>}
                <Button kind="outline" disabled={!last} onClick={() => last && void unbeat(last)}>
                  Undo{last && <span className="hidden-text"> {leaderOf(last)}</span>}
                </Button>
              </div>
            )}
          </section>
        ) : undefined
      }
    >
      {gyms.length === 0 ? <p className="dashed">This game has no gyms.</p> : <CapsChart gyms={gyms} next={next} highest={highest?.level ?? null} beaten={beaten} yours={canEdit} />}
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
          <h2>All gyms</h2>
          <ul className="gym-list">
            {gyms.map((gym) => {
              const by = players.filter((p) => everyoneOpen.badges.some((b) => b.user_id === p.id && b.gym_id === gym.id));
              return (
                <li key={gym.id} className={gym.id === next?.id ? 'gym-row gym-row-next' : 'gym-row'}>
                  <GymBadge gym={gym} won={beaten.has(gym.id)} />
                  <div className="gym-row-text">
                    <strong>{leaderOf(gym)}</strong>
                    <span className="muted">{[where(gym), gymType(gym)].filter(Boolean).join(', ')}</span>
                    {by.length > 0 && (
                      <span className="tags">
                        {together ? (
                          <>
                            <span className="hidden-text">Beaten by </span>
                            {by.map((p) => (
                              <PlayerTag key={p.id} id={p.id} />
                            ))}
                          </>
                        ) : (
                          <span className="tag tag-small tag-gold">
                            <Icon name="check" size={14} /> Beaten
                          </span>
                        )}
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
      {offer}
    </Layout>
  );
}

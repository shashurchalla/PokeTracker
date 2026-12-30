import { useCallback, useState } from 'react';
import { ButtonLink } from '../components/Button';
import { Field } from '../components/Field';
import { GameRow } from '../components/GameRow';
import { SearchTags } from '../components/SearchTags';
import { TopBar } from '../components/pieces';
import { PillGroup } from '../components/PillGroup';
import { store } from '../data/store';
import { useLoad } from '../data/useLoad';
import { customGameInfo, GAME_TAGS, GAMES, searchGames } from '../game/games';
import { plural } from '../game/progress';

const KINDS = [
  { value: 'all', label: 'All' },
  { value: 'custom', label: 'Custom' },
  { value: 'hack', label: 'ROM hacks' },
  { value: 'main', label: 'Main games' },
] as const;

export function LibraryPage() {
  const custom = useLoad(useCallback(async () => {
    const [games, profile] = await Promise.all([store.listCustomGames(), store.getProfile()]);
    return games.map((g) => ({ ...g, mine: g.owner_id === profile.id }));
  }, []));
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState<(typeof KINDS)[number]['value']>('all');
  const mine = custom.data ?? [];
  const games = searchGames([...mine.map(customGameInfo), ...GAMES], search).filter((g) => kind === 'all' || g.kind === kind);
  return (
    <div className="page page-medium">
      <TopBar title="Game library" back="/settings" />
      <main className="page-main">
        <ButtonLink to="/library/new" wide>
          Add a custom game
        </ButtonLink>
        <Field label="Search games" hideLabel type="search" placeholder="Search games or regions" value={search} onValue={setSearch} />
        <SearchTags tags={GAME_TAGS} value={search} onValue={setSearch} />
        <PillGroup label="Kind of game" options={KINDS} value={kind} onValue={setKind} />
        {custom.status === 'failed' && (
          <p className="warning" role="alert">
            Your custom games didn't load. {custom.message}
          </p>
        )}
        <p className="muted">"Unchecked" means the route and levels haven't been compared with the game yet, so some may be off.</p>
        <ul className="game-list">
          {games.map((g) => {
            const own = mine.find((m) => m.id === g.id);
            return (
              <li key={g.id}>
                <GameRow game={g} text={own && `${own.mine ? 'Made by you' : 'Shared with you'}, ${plural(own.data.stops.length, 'stop')}`}>
                  {own && (
                    <ButtonLink to={`/library/${own.id}`} kind="quiet" small>
                      {own.mine ? 'Edit' : 'View'}<span className="hidden-text"> {own.name}</span>
                    </ButtonLink>
                  )}
                </GameRow>
              </li>
            );
          })}
        </ul>
        {games.length === 0 && <p className="muted">{kind === 'custom' && !search ? 'You have no custom games yet.' : 'No games match.'}</p>}
      </main>
    </div>
  );
}

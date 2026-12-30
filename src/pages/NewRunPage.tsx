import { useCallback, useMemo, useState } from 'react';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { GameRow } from '../components/GameRow';
import { Icon } from '../components/icons';
import { SearchTags } from '../components/SearchTags';
import type { IconName } from '../components/icons';
import { capital, lookColors, TopBar } from '../components/pieces';
import { PillGroup } from '../components/PillGroup';
import { choicesFor, RuleSwitches, toNewRules } from '../components/RuleSwitches';
import { RunCard } from '../components/RunCard';
import { PickedPicture, saveThumbnail, ThumbnailPicker } from '../components/ThumbnailPicker';
import type { PickedThumbnail } from '../components/ThumbnailPicker';
import { LIMITS, store } from '../data/store';
import type { PlayStyle } from '../data/store';
import { useAction } from '../data/useAction';
import { useLoad } from '../data/useLoad';
import { customGameInfo, fullName, GAME_TAGS, GAMES, searchGames } from '../game/games';
import type { GameInfo } from '../game/games';
import type { Look } from '../game/looks';
import { startingRules } from '../game/rules';
import { Link, navigate } from '../router';
import './NewRunPage.css';

const STYLES: { value: PlayStyle; text: string; look: Look; icon: IconName }[] = [
  { value: 'normal', text: 'Track catches, your team and gyms. No rules.', look: 'sand', icon: 'done' },
  { value: 'nuzlocke', text: 'One catch per location. Fainted means lost.', look: 'red', icon: 'heart' },
  { value: 'linklock', text: 'For two or more players. Linked Pokémon live and die together.', look: 'green', icon: 'link' },
  { value: 'custom', text: 'Start with no rules on and choose your own.', look: 'sky', icon: 'sliders' },
];
const KINDS = [
  { value: 'all', label: 'All' },
  { value: 'main', label: 'Main games' },
  { value: 'hack', label: 'ROM hacks' },
  { value: 'custom', label: 'Custom' },
] as const;
const HEADINGS = ['Name your run and pick a game', 'How do you want to play?', 'Choose your rules', 'Pick a thumbnail'];

export function NewRunPage() {
  const custom = useLoad(useCallback(() => store.listCustomGames(), []));
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState<(typeof KINDS)[number]['value']>('all');
  const [game, setGame] = useState<GameInfo | null>(null);
  const [style, setStyle] = useState<PlayStyle>('nuzlocke');
  const [rules, setRules] = useState(() => choicesFor(startingRules('nuzlocke')));
  const [picked, setPicked] = useState<PickedThumbnail>('color:green');
  const { busy, error, act } = useAction();

  const games = useMemo(() => [...(custom.data ?? []).map(customGameInfo), ...GAMES], [custom.data]);
  const matches = searchGames(games, search).filter((g) => kind === 'all' || g.kind === kind);
  const missing = step === 0 ? (!name.trim() ? 'Name your run to continue.' : !game ? 'Pick a game to continue.' : null) : null;

  const go = (to: number) => {
    setStep(to);
    window.scrollTo(0, 0);
    document.getElementById('step')?.focus({ preventScroll: true });
  };
  const start = async () => {
    let id = '';
    const done = await act(async () => {
      id = await store.createRun({
        name,
        ...(game!.kind === 'custom' ? { custom_game: game!.id } : { game_id: game!.id, game_name: fullName(game!) }),
        play_style: style,
        thumbnail: await saveThumbnail(picked),
        rules: toNewRules(rules),
      });
    });
    if (done) navigate(`/run/${id}`, { replace: true });
  };

  const summary = (
    <>
      <RunCard
        name={name.trim() || 'Untitled run'}
        gameName={game ? fullName(game) : 'No game picked yet'}
        style={style}
        look={typeof picked === 'string' ? picked : ''}
        picture={<PickedPicture picked={picked} />}
      />
      <dl className="new-run-facts">
        <dt>Rules</dt>
        <dd>{rules.filter((r) => r.enabled).length} on</dd>
      </dl>
    </>
  );

  return (
    <div className="page new-run">
      <TopBar title="New run" onClose={() => navigate('/')}>
        <div className="new-run-steps" role="img" aria-label={`Step ${step + 1} of 4`}>
          {HEADINGS.map((h, i) => (
            <span key={h} className={i <= step ? 'on' : ''} />
          ))}
        </div>
      </TopBar>
      <div className="new-run-columns">
        <main className="page-main">
          <h2 id="step" tabIndex={-1}>
            {HEADINGS[step]}
          </h2>
          {step === 0 && (
            <>
              <Field label="Name" placeholder="Give this run a name" maxLength={LIMITS.runName} value={name} onValue={setName} />
              <Field label="Pokémon game" type="search" placeholder="Search games or regions" value={search} onValue={setSearch} />
              <SearchTags tags={GAME_TAGS} value={search} onValue={setSearch} />
              <PillGroup label="Kind of game" options={KINDS} value={kind} onValue={setKind} />
              {game && !matches.includes(game) && <p className="muted">Picked: {fullName(game)}</p>}
              {custom.status === 'failed' && <p className="muted">Your custom games didn't load. {custom.message}</p>}
              <div className="game-list" role="radiogroup" aria-label="Pokémon game">
                {matches.map((g) => (
                  <label key={g.id} className="game-pick">
                    <input type="radio" name="game" checked={game?.id === g.id} onChange={() => setGame(g)} />
                    <GameRow game={g} />
                  </label>
                ))}
              </div>
              {matches.length === 0 && (
                <p className="muted">
                  {kind === 'custom' && !search ? 'You have no custom games yet. ' : 'No games match. '}
                  <Link to="/library/new">Make a custom game</Link>
                </p>
              )}
            </>
          )}
          {step === 1 && (
            <div className="style-list" role="radiogroup" aria-labelledby="step">
              {STYLES.map((s) => (
                <label key={s.value} className="style-pick" style={lookColors(s.look)}>
                  <input
                    type="radio"
                    name="style"
                    aria-label={s.value === 'linklock' ? 'Linklock. Coming later.' : capital(s.value)}
                    disabled={s.value === 'linklock'}
                    checked={style === s.value}
                    onChange={() => {
                      setStyle(s.value);
                      // Keep the player's own rules when the starting set changes.
                      setRules((now) => [...choicesFor(startingRules(s.value)), ...now.filter((r) => r.label !== null)]);
                    }}
                  />
                  <span className="style-card">
                    <span className="style-text">
                      <strong>{capital(s.value)}</strong>
                      <span>{s.text}</span>
                      {s.value === 'linklock' && <span className="tag tag-small tag-plain">Coming later</span>}
                    </span>
                    <span className="style-icon">
                      <Icon name={s.icon} size={36} />
                    </span>
                  </span>
                </label>
              ))}
            </div>
          )}
          {step === 2 && (
            <>
              <p className="muted">The app holds you to First encounter. The other rules are reminders, so it points out when one is about to be broken and lets you carry on. You can change them later.</p>
              <RuleSwitches choices={rules} onChoices={setRules} />
            </>
          )}
          {step === 3 && (
            <>
              <ThumbnailPicker value={picked} onValue={setPicked} />
              <section className="new-run-summary-phone">
                <h2>Your run</h2>
                {summary}
              </section>
            </>
          )}
          {error && (
            <p className="warning" role="alert">
              <Icon name="alert" /> {error}
            </p>
          )}
        </main>
        <aside className="card new-run-summary" aria-label="Your run">
          <h2>Your run</h2>
          {summary}
        </aside>
      </div>
      <div className="bottom-bar">
        {missing && <p>{missing}</p>}
        <div className="button-row">
          <Button kind="outline" onClick={() => (step === 0 ? navigate('/') : go(step - 1))}>
            {step === 0 ? 'Cancel' : 'Back'}
          </Button>
          {step < 3 ? (
            <Button disabled={missing !== null} onClick={() => go(step + 1)}>
              Continue
            </Button>
          ) : (
            <Button disabled={busy} onClick={() => void start()}>
              Start run
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

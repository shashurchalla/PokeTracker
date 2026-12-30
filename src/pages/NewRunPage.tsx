import { useCallback, useMemo, useRef, useState } from 'react';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { GameRow } from '../components/GameRow';
import { Icon } from '../components/icons';
import { SearchTags } from '../components/SearchTags';
import type { IconName } from '../components/icons';
import { capital, lookColors, TopBar } from '../components/pieces';
import { PillGroup } from '../components/PillGroup';
import { choicesFor, RuleSwitches, toNewRules } from '../components/RuleSwitches';
import { Cartridge } from '../components/Cartridge';
import { CartridgeColors } from '../components/CartridgeColors';
import { Switch } from '../components/Switch';
import { VIEW_HINT } from '../components/Together';
import { PickedPicture, saveThumbnail, ThumbnailPicker } from '../components/ThumbnailPicker';
import type { PickedThumbnail } from '../components/ThumbnailPicker';
import { account } from '../data/account';
import { friendCodeProblem, showFriendCode } from '../data/friendCode';
import { hasServer, LIMITS, store } from '../data/store';
import type { CartridgeColor, PlayStyle } from '../data/store';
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
const HEADINGS = {
  game: 'Name your run and pick a game',
  style: 'How do you want to play?',
  people: "Who's playing with you?",
  rules: 'Choose your rules',
  thumbnail: 'Pick a thumbnail',
};
type Step = keyof typeof HEADINGS;

export function NewRunPage() {
  const custom = useLoad(useCallback(() => store.listCustomGames(), []));
  const [step, setStep] = useState<Step>('game');
  const [withOthers, setWithOthers] = useState(false);
  const [codes, setCodes] = useState<string[]>([]);
  const [share, setShare] = useState(false);
  // Kept, so trying again after a lost connection doesn't start a second run.
  const made = useRef('');
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState<(typeof KINDS)[number]['value']>('all');
  const [game, setGame] = useState<GameInfo | null>(null);
  const [style, setStyle] = useState<PlayStyle>('nuzlocke');
  const [rules, setRules] = useState(() => choicesFor(startingRules('nuzlocke'), 'nuzlocke'));
  const [picked, setPicked] = useState<PickedThumbnail>('color:cave');
  const [color, setColor] = useState<CartridgeColor | null>(null);
  const { busy, error, act } = useAction();

  const games = useMemo(() => [...(custom.data ?? []).map(customGameInfo), ...GAMES], [custom.data]);
  const matches = searchGames(games, search).filter((g) => kind === 'all' || g.kind === kind);
  const isLinklock = style === 'linklock';
  const together = withOthers || isLinklock;
  const steps: Step[] = together ? ['game', 'style', 'people', 'rules', 'thumbnail'] : ['game', 'style', 'rules', 'thumbnail'];
  const at = steps.indexOf(step);
  const missing =
    step === 'game'
      ? !name.trim()
        ? 'Name your run to continue.'
        : !game
          ? 'Pick a game to continue.'
          : null
      : step === 'people' && isLinklock && codes.length === 0
        ? 'Add at least one player to continue.'
        : null;
  const pickStyle = (next: PlayStyle) => {
    setStyle(next);
    // Keep the player's own rules when the starting set changes.
    setRules((now) => [...choicesFor(startingRules(next), next), ...now.filter((r) => r.label !== null)]);
  };

  const go = (to: Step) => {
    setStep(to);
    window.scrollTo(0, 0);
    document.getElementById('step')?.focus({ preventScroll: true });
  };
  const start = async () => {
    const done = await act(async () => {
      made.current ||= await store.createRun({
        name,
        ...(game!.kind === 'custom' ? { custom_game: game!.id } : { game_id: game!.id, game_name: fullName(game!) }),
        play_style: style,
        thumbnail: await saveThumbnail(picked),
        rules: toNewRules(rules),
        invite: together ? codes : [],
      });
      if (color) await store.setCartridge(made.current, color);
      if (share) await store.setSharing(made.current, true);
    });
    if (done) navigate(`/run/${made.current}`, { replace: true });
  };

  const summary = (
    <>
      <div className="new-run-cartridge">
        <Cartridge
          name={name.trim() || 'Untitled run'}
          gameName={game ? fullName(game) : 'No game picked yet'}
          style={style}
          color={color}
          players={together ? 1 + codes.length : 1}
          picture={<PickedPicture picked={picked} region={game?.region} />}
        />
      </div>
      <dl className="new-run-facts">
        {together && (
          <>
            <dt>Players</dt>
            <dd>{codes.length === 0 ? 'Only you so far' : `You and ${codes.length} invited`}</dd>
          </>
        )}
        {hasServer && (
          <>
            <dt>Who can view</dt>
            <dd>{share ? 'Anyone with the link' : together ? 'Only players' : 'Only you'}</dd>
          </>
        )}
        <dt>Rules</dt>
        <dd>{rules.filter((r) => r.enabled).length} on</dd>
      </dl>
    </>
  );

  return (
    <div className="page new-run">
      <TopBar title="New run" onClose={() => navigate('/')}>
        <div className="new-run-steps" role="img" aria-label={`Step ${at + 1} of ${steps.length}`}>
          {steps.map((s, i) => (
            <span key={s} className={i <= at ? 'on' : ''} />
          ))}
        </div>
      </TopBar>
      <div className="new-run-columns">
        <main className="page-main">
          <h2 id="step" tabIndex={-1}>
            {step === 'people' && isLinklock ? 'Who are you linking with?' : HEADINGS[step]}
          </h2>
          {step === 'game' && (
            <>
              <Field label="Name" placeholder="Give this run a name" maxLength={LIMITS.runName} value={name} onValue={setName} />
              <Field label="Pokémon game" type="search" placeholder="Search games or regions" value={search} onValue={setSearch} />
              <SearchTags tags={GAME_TAGS} value={search} onValue={setSearch} />
              {hasServer && (
                <div className="together-switch">
                  <Switch
                    label="Play with other people"
                    hint={together ? 'You add them after picking how to play.' : 'Off. This run is just for you.'}
                    checked={together}
                    onChecked={(on) => {
                      setWithOthers(on);
                      if (!on && isLinklock) pickStyle('nuzlocke');
                    }}
                  />
                </div>
              )}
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
          {step === 'style' && (
            <div className="style-list" role="radiogroup" aria-labelledby="step">
              {STYLES.map((s) => (
                <label key={s.value} className="style-pick" style={lookColors(s.look)}>
                  <input
                    type="radio"
                    name="style"
                    aria-label={s.value === 'linklock' && !hasServer ? 'Linklock. Coming later.' : capital(s.value)}
                    disabled={s.value === 'linklock' && !hasServer}
                    checked={style === s.value}
                    onChange={() => pickStyle(s.value)}
                  />
                  <span className="style-card">
                    <span className="style-text">
                      <strong>{capital(s.value)}</strong>
                      <span>{s.text}</span>
                      {s.value === 'linklock' && !hasServer && <span className="tag tag-small tag-plain">Coming later</span>}
                    </span>
                    <span className="style-icon">
                      <Icon name={s.icon} size={36} />
                    </span>
                  </span>
                </label>
              ))}
            </div>
          )}
          {step === 'style' && isLinklock && !withOthers && <p className="muted">Linklocks need other players, so you add them in the next step.</p>}
          {step === 'people' && (
            <>
              <p>
                {isLinklock ? `Everyone plays ${game ? fullName(game) : 'the same game'}.` : 'Nothing is linked. If you lose a Pokémon, theirs are safe.'} Invites go out when you start the run.
              </p>
              <AddPeople codes={codes} onCodes={setCodes} />
              <ShareSwitch share={share} onShare={setShare} />
            </>
          )}
          {step === 'rules' && (
            <>
              <p className="muted">{isLinklock ? 'The app carries out Linked fates and First encounter.' : 'The app holds you to First encounter.'} The other rules are reminders, so it points out when one is about to be broken and lets you carry on. You can change them later.</p>
              <RuleSwitches style={style} choices={rules} onChoices={setRules} />
            </>
          )}
          {step === 'thumbnail' && (
            <>
              <ThumbnailPicker value={picked} onValue={setPicked} />
              <h3>Cartridge color</h3>
              <CartridgeColors value={color} onValue={setColor} style={style} />
              {hasServer && !together && <ShareSwitch share={share} onShare={setShare} />}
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
          <Button kind="outline" onClick={() => (at === 0 ? navigate('/') : go(steps[at - 1]!))}>
            {at === 0 ? 'Cancel' : 'Back'}
          </Button>
          {at < steps.length - 1 ? (
            <Button disabled={missing !== null} onClick={() => go(steps[at + 1]!)}>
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

const ShareSwitch = ({ share, onShare }: { share: boolean; onShare: (share: boolean) => void }) => (
  <div className="together-switch">
    <Switch label="Anyone with the link can view" hint={share ? VIEW_HINT.on : VIEW_HINT.off} checked={share} onChecked={onShare} />
  </div>
);

/** Friend codes to invite. Whether a code belongs to anyone is only known when the run starts. */
function AddPeople({ codes, onCodes }: { codes: string[]; onCodes: (codes: string[]) => void }) {
  const own = useLoad(account.details);
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState('');
  const add = () => {
    const wrong = friendCodeProblem(typed);
    if (wrong) return setProblem(wrong);
    const code = showFriendCode(typed);
    if (own.data && code === showFriendCode(own.data.friend_code)) return setProblem("That's your own code. Ask your friend for theirs.");
    if (codes.includes(code)) return setProblem('That player is on the list already.');
    if (codes.length >= LIMITS.players - 1) return setProblem(`A run can have up to ${LIMITS.players} players.`);
    onCodes([...codes, code]);
    setTyped('');
    setProblem('');
  };
  return (
    <>
      <form
        className="together-add"
        onSubmit={(event) => {
          event.preventDefault();
          add();
        }}
      >
        <Field
          label="Friend code"
          placeholder="ABCD-EFGH"
          maxLength={12}
          autoComplete="off"
          value={typed}
          onValue={(text) => {
            setTyped(text);
            setProblem('');
          }}
        />
        <Button type="submit" kind="quiet" disabled={!typed.trim()}>
          Add
        </Button>
      </form>
      <p role="alert">{problem}</p>
      <ul className="together-people">
        <li>
          <Icon name="done" size={42} />
          <span>
            <strong>You</strong>
            <small>The creator</small>
          </span>
        </li>
        {codes.map((code) => (
          <li key={code}>
            <Icon name="invite" size={42} />
            <span>
              <strong>{code}</strong>
              <small>Will be invited</small>
            </span>
            <button type="button" className="icon-button" aria-label={`Remove ${code}`} onClick={() => onCodes(codes.filter((c) => c !== code))}>
              <Icon name="close" size={18} />
            </button>
          </li>
        ))}
      </ul>
      <p className="muted">Your friends find their code under Settings.{own.data && ` Yours is ${showFriendCode(own.data.friend_code)}.`}</p>
    </>
  );
}

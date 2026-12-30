// Sheets for playing with others: inviting, who can view, reporting a broken rule, and answering invites.
import { useCallback, useState } from 'react';
import { friendCodeProblem, showFriendCode } from '../data/friendCode';
import { LIMITS, store } from '../data/store';
import type { Invite, Player, Run } from '../data/store';
import { useAction } from '../data/useAction';
import { useLoad } from '../data/useLoad';
import { listNames } from '../game/groupStats';
import { rulesFor } from '../game/rules';
import { plural } from '../game/progress';
import { Button } from './Button';
import { Field } from './Field';
import { Icon } from './icons';
import { Avatar, Failed } from './pieces';
import { PillGroup } from './PillGroup';
import { Sheet } from './Sheet';
import { Switch } from './Switch';
import './Together.css';

const Problem = ({ children }: { children: string }) => (
  <p className="warning" role="alert">
    <Icon name="alert" /> {children}
  </p>
);
const nameFor = (me: string | null) => (p: Player) => (p.id === me ? 'You' : p.display_name);

/** Loads the run for a sheet, so it's as good from the home page as from inside the run. */
function useDetails(run: Run) {
  return useLoad(useCallback(() => store.getRun(run.id), [run.id]));
}

export function InviteSheet({ run, onClose }: { run: Run; onClose: () => void }) {
  const details = useDetails(run);
  const waiting = useLoad(useCallback(() => store.countWaiting(run.id), [run.id]));
  const [code, setCode] = useState('');
  const [said, setSaid] = useState('');
  const { busy, error, act } = useAction();
  const alone = details.data?.players.length === 1;
  return (
    <Sheet title="Invite a player" onClose={onClose}>
      <p>
        {run.play_style === 'linklock'
          ? 'They join your linklock from the current attempt.'
          : alone
            ? 'This becomes a run with other people. Nothing is linked, and nothing you logged changes.'
            : 'They join from the current attempt. Nothing is linked.'}
      </p>
      <form
        className="together-add"
        onSubmit={async (event) => {
          event.preventDefault();
          setSaid('');
          if (!(await act(() => store.sendInvite(run.id, code)))) return;
          setSaid(`Invite sent to ${showFriendCode(code)}.`);
          setCode('');
          waiting.reload();
        }}
      >
        <Field label="Friend code" placeholder="ABCD-EFGH" maxLength={12} autoComplete="off" value={code} onValue={setCode} />
        <Button type="submit" disabled={busy || friendCodeProblem(code) !== null}>
          Invite
        </Button>
      </form>
      <p role="status">{said}</p>
      {error && <Problem>{error}</Problem>}
      {details.data && <PeopleList people={details.data.players.map((p) => ({ player: p, text: p.id === details.data!.me ? 'You, the creator' : 'Playing' }))} />}
      {(waiting.data ?? 0) > 0 && <p className="muted">{plural(waiting.data!, 'invite')} still waiting for an answer.</p>}
      <p className="muted">Your friends find their code under Settings.</p>
    </Sheet>
  );
}

function PeopleList({ people }: { people: { player: Player; text: string }[] }) {
  return (
    <ul className="together-people">
      {people.map(({ player, text }) => (
        <li key={player.id}>
          <Avatar profile={player} size={42} />
          <span>
            <strong>{player.display_name}</strong>
            <small>{text}</small>
          </span>
        </li>
      ))}
    </ul>
  );
}

export const VIEW_HINT = {
  on: 'No account needed. They can look but not change anything. Anyone the link is passed on to can open it.',
  off: 'Off. Only the players can see this run.',
};

export function ViewersSheet({ run, onClose, onChanged }: { run: Run; onClose: () => void; onChanged: () => void }) {
  const details = useDetails(run);
  const [said, setSaid] = useState('');
  const { busy, error, act } = useAction();
  const data = details.data;
  const link = data?.share ? `${location.origin}/view/${data.share}` : '';
  const isCreator = data !== null && data.me === data.run.creator_id;
  return (
    <Sheet
      title="Who can view this run?"
      onClose={onClose}
      actions={
        <Button kind="outline" onClick={onClose}>
          Done
        </Button>
      }
    >
      {!data && details.status === 'failed' && <Failed title="This didn't load" message={details.message} onRetry={details.retry} />}
      {!data && details.status === 'waiting' && <p role="status">Loading…</p>}
      {data && isCreator && (
        <div className="together-switch">
          <Switch
            label="Anyone with the link can view"
            hint={data.share ? VIEW_HINT.on : VIEW_HINT.off}
            checked={data.share !== null}
            onChecked={(on) => {
              if (busy) return;
              setSaid('');
              void act(() => store.setSharing(run.id, on)).then(() => {
                details.reload();
                onChanged();
              });
            }}
          />
        </div>
      )}
      {data && !isCreator && <p>{data.share ? VIEW_HINT.on : VIEW_HINT.off} Only the creator can change this.</p>}
      {link && (
        <div className="together-add">
          <Field label="Link" readOnly value={link} onValue={() => {}} onFocus={(event) => event.target.select()} />
          <Button
            onClick={() =>
              navigator.clipboard.writeText(link).then(
                () => setSaid('Copied.'),
                () => setSaid('Select the link and copy it yourself.'),
              )
            }
          >
            Copy
          </Button>
        </div>
      )}
      <p role="status">{said}</p>
      {error && <Problem>{error}</Problem>}
      {data && <p className="muted">Viewers see display names, never friend codes or email addresses.{isCreator && ' Turning this off stops the link for good. Turning it on again makes a new one.'}</p>}
    </Sheet>
  );
}

export function ReportSheet({ run, onClose, onDone, ruleKey }: { run: Run; onClose: () => void; onDone: () => void; ruleKey?: string }) {
  const details = useDetails(run);
  const [picked, setPicked] = useState(ruleKey ?? '');
  const [player, setPlayer] = useState('');
  const [note, setNote] = useState('');
  const { busy, error, act } = useAction();
  const data = details.data;
  const names = new Map(rulesFor(run.play_style).map((r) => [r.key, r.name]));
  // Linked fates can't be broken, because the app carries it out.
  const rules = (data?.rules ?? []).filter((r) => r.enabled && r.rule_key !== 'link').map((r) => ({ value: r.rule_key, label: r.label ?? names.get(r.rule_key) ?? r.rule_key }));
  const open = data?.attempts.find((a) => a.ended_at === null);
  return (
    <Sheet
      title="Report a broken rule"
      onClose={onClose}
      actions={
        <>
          <Button kind="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={busy || !open || !player || !rules.some((r) => r.value === picked)}
            onClick={async () => {
              if (!(await act(() => store.reportBreak({ attempt_id: open!.id, rule_key: picked, offender_id: player, note })))) return;
              onDone();
              onClose();
            }}
          >
            Report
          </Button>
        </>
      }
    >
      <p>Everyone in this run will see it on the rules page.</p>
      {!data && details.status === 'failed' && <Failed title="This didn't load" message={details.message} onRetry={details.retry} />}
      {data && rules.length === 0 && <p>No rules are on in this run.</p>}
      {data && rules.length > 0 && (
        <>
          <div className="together-pick">
            <h3>Which rule?</h3>
            <PillGroup label="Which rule?" options={rules} value={picked} onValue={setPicked} />
          </div>
          <div className="together-pick">
            <h3>Who broke it?</h3>
            <PillGroup label="Who broke it?" options={data.players.map((p) => ({ value: p.id, label: nameFor(data.me)(p) }))} value={player} onValue={setPlayer} />
          </div>
          <Field label="What happened? (optional)" placeholder="For example, second catch on Route 104" maxLength={LIMITS.ruleNote} value={note} onValue={setNote} />
        </>
      )}
      {error && <Problem>{error}</Problem>}
    </Sheet>
  );
}

/** Who keeps playing after this player leaves. */
export function StayingBehind({ run }: { run: Run }) {
  const { data } = useDetails(run);
  if (!data) return <p>Your tracker for this run is deleted for good. The other players keep theirs.</p>;
  const others = data.players.filter((p) => p.id !== data.me).map((p) => p.display_name);
  const takesOver = data.me === data.run.creator_id;
  return (
    <p>
      Your tracker for this run is deleted for good. {listNames(others)} {others.length === 1 ? 'keeps' : 'keep'} theirs
      {takesOver && (others.length === 1 ? ' and takes over the rules' : `, and ${others[0]} takes over the rules`)}.
    </p>
  );
}

export function InvitesSheet({ invites, onClose, onAnswered }: { invites: Invite[]; onClose: () => void; onAnswered: (joined: boolean) => void }) {
  const { busy, error, act } = useAction();
  const answer = async (invite: Invite, accept: boolean) => {
    await act(() => store.respondInvite(invite.id, accept));
    // Either way, what's left has to be looked up again.
    onAnswered(accept);
  };
  return (
    <Sheet title="Notifications" onClose={onClose}>
      {invites.length === 0 && <p>No invites right now.</p>}
      <ul className="together-invites">
        {invites.map((i) => (
          <li key={i.id}>
            <p>
              <strong>{i.from_name}</strong> invited you to {i.run_name}, {i.game_name}.
            </p>
            <div className="button-row">
              <Button disabled={busy} onClick={() => void answer(i, true)}>
                Accept<span className="hidden-text"> {i.run_name}</span>
              </Button>
              <Button kind="outline" disabled={busy} onClick={() => void answer(i, false)}>
                Deny<span className="hidden-text"> {i.run_name}</span>
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {error && <Problem>{error}</Problem>}
    </Sheet>
  );
}

import { useState } from 'react';
import { Button } from '../components/Button';
import { useHumanCheck } from '../components/HumanCheck';
import { Icon } from '../components/icons';
import { PasswordField } from '../components/PasswordField';
import { Sheet } from '../components/Sheet';
import { account } from '../data/account';
import { passwordProblem } from '../data/accountRules';
import { useAction } from '../data/useAction';
import { useLoad } from '../data/useLoad';

const Problem = ({ children }: { children: string }) => (
  <p className="warning" role="alert">
    <Icon name="alert" /> {children}
  </p>
);

export function AccountCard() {
  const details = useLoad(account.details);
  const [changing, setChanging] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [done, setDone] = useState('');
  const { busy, act } = useAction();
  const code = details.data && `${details.data.friend_code.slice(0, 4)}-${details.data.friend_code.slice(4)}`;

  return (
    <section className="card">
      <h2>Account</h2>
      {details.data ? (
        <dl className="account-facts">
          <dt>Email address</dt>
          <dd>{details.data.email}</dd>
          <dt>Friend code</dt>
          <dd className="account-code">{code}</dd>
        </dl>
      ) : details.status === 'failed' ? (
        <>
          <Problem>{details.message}</Problem>
          <Button kind="outline" onClick={details.retry}>
            Try again
          </Button>
        </>
      ) : (
        <p role="status">Loading your account…</p>
      )}
      <p className="muted">Friends use your code to invite you. No other player can see your email address.</p>
      <Button
        kind="outline"
        onClick={() => {
          setDone('');
          setChanging(true);
        }}
      >
        Change password
      </Button>
      <Button kind="outline" disabled={busy} onClick={() => void act(account.logOut)}>
        Log out
      </Button>
      <button type="button" className="button button-danger" onClick={() => setLeaving(true)}>
        Delete account
      </button>
      <p role="status">{done}</p>
      {leaving && <DeleteAccount onClose={() => setLeaving(false)} />}
      {changing && (
        <ChangePassword
          onClose={() => setChanging(false)}
          onDone={() => {
            setChanging(false);
            setDone('Password changed. Your other devices are logged out.');
          }}
        />
      )}
    </section>
  );
}

function DeleteAccount({ onClose }: { onClose: () => void }) {
  const [password, setPassword] = useState('');
  const human = useHumanCheck();
  const { busy, error, act } = useAction();
  return (
    <Sheet
      title="Delete your account?"
      onClose={onClose}
      actions={
        <>
          <Button kind="outline" onClick={onClose}>
            Keep it
          </Button>
          <Button disabled={busy || !human.ready || !password} onClick={() => void act(() => account.deleteAccount(password, human.pass))}>
            Delete account
          </Button>
        </>
      }
    >
      <p>Your account, your runs, your pictures and your custom games are deleted for good. Nobody can bring them back.</p>
      <p>In runs with friends, only your side is deleted. They keep theirs.</p>
      <PasswordField label="Your password" value={password} onValue={setPassword} />
      {human.box}
      {error && <Problem>{error}</Problem>}
    </Sheet>
  );
}

function ChangePassword({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const human = useHumanCheck();
  const { busy, error, act } = useAction();
  return (
    <Sheet
      title="Change password"
      onClose={onClose}
      actions={
        <>
          <Button kind="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={busy || !human.ready || !current || passwordProblem(next) !== null} onClick={async () => (await act(() => account.changePassword(current, next, human.pass))) && onDone()}>
            Save password
          </Button>
        </>
      }
    >
      <PasswordField label="Password you use now" value={current} onValue={setCurrent} />
      <PasswordField label="New password" isNew value={next} onValue={setNext} />
      <p className="muted">There's no way to reset a lost password. Save it somewhere safe.</p>
      {human.box}
      {error && <Problem>{error}</Problem>}
    </Sheet>
  );
}

import { useState } from 'react';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { useHumanCheck } from '../components/HumanCheck';
import { Icon } from '../components/icons';
import { PasswordField } from '../components/PasswordField';
import { account } from '../data/account';
import { ACCOUNT_LIMITS, emailProblem, nameProblem, passwordProblem } from '../data/accountRules';
import { LIMITS } from '../data/store';
import { useAction } from '../data/useAction';
import { Link } from '../router';
import './LoginPage.css';

function Route() {
  return (
    <svg className="login-route" viewBox="0 0 320 110" fill="none" aria-hidden="true">
      <path d="M12 24H250a30 30 0 0 1 0 60H70" />
      <circle cx="24" cy="24" r="11" />
      <circle cx="98" cy="24" r="11" />
      <circle cx="244" cy="84" r="11" />
      <circle cx="158" cy="84" r="11" />
      <path className="login-gym" d="M172 6l17 9v18l-17 9-17-9V15z" />
      <circle className="login-here" cx="70" cy="84" r="15" />
    </svg>
  );
}

export function LoginPage({ isNew }: { isNew: boolean }) {
  const [email, setEmail] = useState('');
  return (
    <div className="login">
      <header className="login-top">
        <h1>PokéTracker</h1>
        <Route />
        <p>Track every catch, loss and badge, on your own or linked with friends.</p>
      </header>
      <main className="login-main">
        <LoginForm key={String(isNew)} isNew={isNew} email={email} onEmail={setEmail} />
      </main>
    </div>
  );
}

const Problem = ({ children }: { children: string }) => (
  <p className="field-note field-error" role="alert">
    <Icon name="alert" size={18} /> {children}
  </p>
);

function LoginForm({ isNew, email, onEmail }: { isNew: boolean; email: string; onEmail: (email: string) => void }) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [tried, setTried] = useState(false);
  const [early, setEarly] = useState(false);
  const human = useHumanCheck();
  const { busy, error, act, clear } = useAction();

  const nameError = isNew && tried ? nameProblem(name) : null;
  const emailError = tried ? emailProblem(email) : null;
  const waiting = early && !human.ready ? "Finish the check that you're human first." : null;
  const passwordError = !tried ? null : isNew ? passwordProblem(password) : password ? null : 'Enter your password.';
  const problem = error ?? passwordError ?? waiting;

  const submit = async () => {
    setTried(true);
    clear();
    setEarly(false);
    if ((isNew && (nameProblem(name) || passwordProblem(password))) || emailProblem(email) || !password) return;
    if (!human.ready) return setEarly(true);
    const done = await act(() => (isNew ? account.signUp(email, name, password, human.pass) : account.logIn(email, password, human.pass)));
    if (done) return;
    setPassword('');
    human.again();
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) void submit();
      }}
    >
      <h2>{isNew ? 'Create your account' : 'Welcome back'}</h2>
      {isNew && (
        <Field label="Display name" placeholder="What friends see" autoComplete="nickname" maxLength={LIMITS.displayName} value={name} onValue={setName} error={nameError ?? undefined} />
      )}
      <Field
        label="Email address"
        type="email"
        inputMode="email"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={ACCOUNT_LIMITS.email}
        value={email}
        onValue={onEmail}
        error={emailError ?? undefined}
      />
      <PasswordField label="Password" isNew={isNew} placeholder={isNew ? 'Make a password' : 'Your password'} value={password} onValue={setPassword} />
      {isNew && (
        <p className="warning">
          <Icon name="alert" /> There's no way to reset a lost password. Save it somewhere safe.
        </p>
      )}
      {human.box}
      {problem && <Problem>{problem}</Problem>}
      <Button type="submit" disabled={busy}>
        {busy ? 'One moment…' : isNew ? 'Create account' : 'Log in'}
      </Button>
      <p className="login-other">
        {isNew ? 'Already have an account?' : 'New here?'} <Link to={isNew ? '/login' : '/signup'}>{isNew ? 'Log in' : 'Create an account'}</Link>
      </p>
    </form>
  );
}

import { useCallback, useState } from 'react';
import { BringOver } from '../components/BringOver';
import { Button, ButtonLink } from '../components/Button';
import { Field } from '../components/Field';
import { Icon } from '../components/icons';
import { Avatar, Failed, TopBar, Waiting } from '../components/pieces';
import { Sheet } from '../components/Sheet';
import { readBackupFile } from '../data/backupFile';
import { hasServer, LIMITS, store } from '../data/store';
import type { Profile, Theme } from '../data/store';
import { useAction } from '../data/useAction';
import { useLoad } from '../data/useLoad';
import { Link, navigate } from '../router';
import { showTheme } from '../theme';
import { AccountCard } from './AccountCard';
import './SettingsPage.css';

async function handOver(text: string) {
  const name = `poketracker-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([text], name, { type: 'application/json' });
  // An app opened from an iPhone's Home Screen can't download, but it can share a file.
  if (matchMedia('(display-mode: standalone) and (pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === 'AbortError')) throw error;
    });
    return;
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function SettingsPage() {
  const settings = useLoad(useCallback(() => Promise.all([store.getProfile(), store.getPreferences()]), []));
  return (
    <div className="page page-narrow">
      <TopBar title="Settings" back="/" />
      <main className="page-main">
        {settings.data ? (
          <Settings key={settings.data[0].display_name} profile={settings.data[0]} theme={settings.data[1].theme} onChanged={settings.reload} />
        ) : settings.status === 'failed' ? (
          <Failed title="Your settings didn't load" message={settings.message} onRetry={settings.retry} />
        ) : (
          <Waiting what="your settings" />
        )}
      </main>
    </div>
  );
}

const MODES = [
  { mode: 'space', name: 'Space Age', icon: 'sparkle' },
  { mode: 'light', name: 'Light', icon: 'sun' },
  { mode: 'dark', name: 'Dark', icon: 'moon' },
] as const;

function Settings({ profile, theme: saved, onChanged }: { profile: Profile; theme: Theme; onChanged: () => void }) {
  const [name, setName] = useState(profile.display_name);
  const [theme, setTheme] = useState(saved);
  const [backup, setBackup] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [done, setDone] = useState('');
  const { busy, error, act } = useAction();

  const pickTheme = (next: Theme) => {
    setTheme(next);
    showTheme(next);
    void act(() => store.updatePreferences({ theme: next }));
  };
  const refresh = async () => {
    const preferences = await store.getPreferences();
    setTheme(preferences.theme);
    showTheme(preferences.theme);
    onChanged();
  };

  return (
    <>
      {error && !backup && !deleting && (
        <p className="warning" role="alert">
          <Icon name="alert" /> {error}
        </p>
      )}
      <section className="card">
        <div className="settings-me">
          <Avatar profile={profile} size={64} />
          <h2>{profile.display_name}</h2>
        </div>
        <ButtonLink to="/settings/picture" kind="outline">
          Change picture
        </ButtonLink>
        <form
          className="settings-name"
          onSubmit={(event) => {
            event.preventDefault();
            void act(() => store.updateProfile({ display_name: name })).then((ok) => ok && onChanged());
          }}
        >
          <Field label="Display name" maxLength={LIMITS.displayName} value={name} onValue={setName} />
          <Button type="submit" kind="quiet" disabled={busy || !name.trim() || name.trim() === profile.display_name}>
            Save name
          </Button>
        </form>
      </section>
      {hasServer && <AccountCard />}
      {hasServer && <BringOver always />}
      <section className="card">
        <h2 id="appearance">Appearance</h2>
        <div className="settings-themes" role="radiogroup" aria-labelledby="appearance">
          {MODES.map(({ mode, name: label, icon }) => (
            <label key={mode} className={`settings-theme settings-${mode}`}>
              <input type="radio" name="theme" checked={theme === mode} onChange={() => pickTheme(mode)} />
              <span>
                <Icon name={icon} /> {label}
              </span>
            </label>
          ))}
        </div>
      </section>
      <Link to="/library" className="card settings-link">
        <h2>Game library</h2>
        <Icon name="next" />
      </Link>
      <section className="card">
        <h2>Backup</h2>
        <p>
          {hasServer
            ? 'Your runs are saved in your account. A backup is an extra copy of the ones you play alone, in one file.'
            : "Your runs are saved on this device only. Clearing your browser's data deletes them, so keep a backup."}
        </p>
        <Button kind="outline" disabled={busy} onClick={() => void act(async () => handOver(await store.createBackup()))}>
          Download a backup
        </Button>
        <label className="settings-file">
          <input
            type="file"
            accept="application/json,.json"
            aria-label="Restore a backup"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              setDone('');
              if (!file) return;
              void act(async () => {
                const text = await readBackupFile(file);
                await store.checkBackup(text);
                setBackup(text);
              });
            }}
          />
          <span className="button button-outline">Restore a backup</span>
        </label>
        <p role="status">{done}</p>
      </section>
      <button type="button" className="button button-danger" onClick={() => setDeleting(true)}>
        Delete everything
      </button>
      <p className="muted settings-foot">
        <Link to="/credits">Credits</Link>
      </p>
      {backup !== null && (
        <Sheet
          title="Restore this backup?"
          onClose={() => setBackup(null)}
          actions={
            <>
              <Button kind="outline" onClick={() => setBackup(null)}>
                Cancel
              </Button>
              <Button
                disabled={busy}
                onClick={async () => {
                  let result = { added: 0, already: 0 };
                  if (!(await act(async () => void (result = await store.restoreBackup(backup))))) return;
                  setBackup(null);
                  setDone(hasServer ? `Backup restored. Runs added: ${result.added}. Already here: ${result.already}.` : 'Backup restored.');
                  await refresh();
                }}
              >
                Restore
              </Button>
            </>
          }
        >
          <p>
            {hasServer
              ? 'The runs and custom games in the file are added to your account. Nothing you have now is changed or removed.'
              : "Everything saved on this device now is replaced by what's in the file. This can't be undone."}
          </p>
          {error && (
            <p className="warning" role="alert">
              <Icon name="alert" /> {error}
            </p>
          )}
        </Sheet>
      )}
      {deleting && (
        <Sheet
          title="Delete everything?"
          onClose={() => setDeleting(false)}
          actions={
            <>
              <Button kind="outline" onClick={() => setDeleting(false)}>
                Cancel
              </Button>
              <Button
                disabled={busy}
                onClick={async () => {
                  if (!(await act(() => store.deleteEverything()))) return;
                  await refresh();
                  navigate('/', { replace: true });
                }}
              >
                Delete everything
              </Button>
            </>
          }
        >
          <p>
            {hasServer ? 'Every run and custom game in your account will be deleted, on every device. Your account stays.' : 'Every run, custom game and setting on this device will be deleted.'} This
            can't be undone, so download a backup first if you may want it back.
          </p>
          {error && (
            <p className="warning" role="alert">
              <Icon name="alert" /> {error}
            </p>
          )}
        </Sheet>
      )}
    </>
  );
}

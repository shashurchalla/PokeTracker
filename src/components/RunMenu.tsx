import { useState } from 'react';
import { LIMITS, store } from '../data/store';
import type { Run } from '../data/store';
import { useAction } from '../data/useAction';
import { Link } from '../router';
import { Button } from './Button';
import { Field } from './Field';
import { Icon } from './icons';
import type { IconName } from './icons';
import { Sheet } from './Sheet';
import { saveThumbnail, ThumbnailPicker } from './ThumbnailPicker';
import type { PickedThumbnail } from './ThumbnailPicker';
import './RunMenu.css';

type Page = 'menu' | 'rename' | 'thumbnail' | 'duplicate' | 'delete';

interface RunMenuProps {
  run: Run;
  onClose: () => void;
  onChanged: () => void;
  onDeleted: () => void;
  /** Only in the player's own order on the home page. */
  onMove?: (by: -1 | 1) => void;
}

export function RunMenu({ run, onClose, onChanged, onDeleted, onMove }: RunMenuProps) {
  const [page, setPage] = useState<Page>('menu');
  const [name, setName] = useState(run.name);
  const [picked, setPicked] = useState<PickedThumbnail>(run.thumbnail);
  const [withProgress, setWithProgress] = useState(false);
  const { busy, error, act } = useAction();

  const save = async (work: () => Promise<unknown>, after = onChanged) => {
    if (await act(work)) {
      after();
      onClose();
    }
  };
  const row = (icon: IconName, label: string, onClick: () => void, danger = false) => (
    <button type="button" className={danger ? 'list-row list-row-danger' : 'list-row'} onClick={onClick} disabled={busy}>
      <Icon name={icon} /> {label}
    </button>
  );
  const link = (icon: IconName, label: string, to: string) => (
    <Link to={to} className="list-row">
      <Icon name={icon} /> {label}
    </Link>
  );
  const problem = error && (
    <p className="warning" role="alert">
      <Icon name="alert" /> {error}
    </p>
  );
  const cancel = (
    <Button kind="outline" onClick={() => setPage('menu')}>
      Cancel
    </Button>
  );

  if (page === 'rename') {
    return (
      <Sheet
        key={page}
        title="Rename run"
        onClose={onClose}
        actions={
          <>
            {cancel}
            <Button disabled={busy || !name.trim()} onClick={() => void save(() => store.updateRun(run.id, { name }))}>
              Save
            </Button>
          </>
        }
      >
        <Field label="Name" value={name} onValue={setName} maxLength={LIMITS.runName} />
        {problem}
      </Sheet>
    );
  }
  if (page === 'thumbnail') {
    return (
      <Sheet
        key={page}
        title="Change thumbnail"
        onClose={onClose}
        actions={
          <>
            {cancel}
            <Button
              disabled={busy}
              onClick={() => void save(async () => store.updateRun(run.id, { thumbnail: await saveThumbnail(picked) }))}
            >
              Save
            </Button>
          </>
        }
      >
        <ThumbnailPicker value={picked} onValue={setPicked} />
        {problem}
      </Sheet>
    );
  }
  if (page === 'duplicate') {
    const choice = (value: boolean, label: string, text: string) => (
      <label className="menu-choice">
        <input type="radio" name="duplicate" checked={withProgress === value} onChange={() => setWithProgress(value)} />
        <span>
          <strong>{label}</strong>
          {text}
        </span>
      </label>
    );
    return (
      <Sheet
        key={page}
        title="Duplicate run"
        onClose={onClose}
        actions={
          <>
            {cancel}
            <Button disabled={busy} onClick={() => void save(() => store.duplicateRun(run.id, withProgress))}>
              Duplicate
            </Button>
          </>
        }
      >
        <p>Makes a separate run on your home page. This one stays as it is.</p>
        {choice(false, 'Setup only', 'Same game, rules and thumbnail, with a fresh start.')}
        {choice(true, 'Setup and progress', 'Also copies every catch, death and badge.')}
        {problem}
      </Sheet>
    );
  }
  if (page === 'delete') {
    return (
      <Sheet
        key={page}
        title="Delete run"
        onClose={onClose}
        actions={
          <>
            {cancel}
            <Button disabled={busy} onClick={() => void save(() => store.leaveRun(run.id), onDeleted)}>
              Delete run
            </Button>
          </>
        }
      >
        <p>
          <strong>{run.name}</strong> and all of its attempts will be deleted from this device. This can't be undone.
        </p>
        {problem}
      </Sheet>
    );
  }
  return (
    <Sheet key={page} title={run.name} onClose={onClose}>
      <div>
        {onMove && row('up', 'Move up', () => onMove(-1))}
        {onMove && row('down', 'Move down', () => onMove(1))}
        {row('pencil', 'Rename', () => setPage('rename'))}
        {row('picture', 'Change thumbnail', () => setPage('thumbnail'))}
        {link('history', 'Attempts', `/run/${run.id}/attempts`)}
        {link('gym', 'Gyms and caps', `/run/${run.id}/gyms`)}
        {run.finished_at === null
          ? row('flag', 'Mark as finished', () => void save(() => store.updateRun(run.id, { finished_at: new Date().toISOString() })))
          : row('flag', 'Mark as not finished', () => void save(() => store.updateRun(run.id, { finished_at: null })))}
        {row('copy', 'Duplicate', () => setPage('duplicate'))}
        {row('trash', 'Delete run', () => setPage('delete'), true)}
      </div>
      {problem}
    </Sheet>
  );
}

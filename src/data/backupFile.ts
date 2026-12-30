import { LIMITS, StoreError } from './store';

/** Reads a file picked as a backup. Only JSON text gets through; `store.checkBackup` looks at what's in it. */
export async function readBackupFile(file: File): Promise<string> {
  if (file.size > LIMITS.backupBytes) throw new StoreError('invalid', 'That file is too large to be a backup. Nothing was changed.');
  // Some phones don't give a type.
  const named = file.type === 'application/json' || (file.type === '' && /\.json$/i.test(file.name));
  if (named) {
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
      if (text.trimStart().startsWith('{')) return text;
    } catch {
      // Not text, or it couldn't be read.
    }
  }
  throw new StoreError('invalid', "That file isn't a backup from this app. Nothing was changed.");
}

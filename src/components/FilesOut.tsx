import { useEffect, useState } from 'react';
import { Icon } from './icons';
import './FilesOut.css';

const textField = (target: EventTarget | null) =>
  target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && target.type !== 'file');

/** Text on its own is fine. So is a copied spreadsheet, which carries a picture of itself next to its text. */
function carriesFile(data: DataTransfer | null): boolean {
  if (!data?.types.includes('Files')) return false;
  return !(data.types.includes('text/plain') && data.types.includes('text/html'));
}

/**
 * Keeps files and pictures out of everything but the import buttons. Without this, a file dropped on the
 * page opens in place of the app. The import buttons check what they're given themselves.
 */
export function FilesOut() {
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let timer = 0;
    const refuse = (event: Event, message: string) => {
      event.preventDefault();
      setNotice(message);
      clearTimeout(timer);
      timer = window.setTimeout(() => setNotice(''), 5000);
    };
    const TEXT_ONLY = 'Only text can go in a text field.';
    const onPaste = (event: ClipboardEvent) => {
      if (textField(event.target) && carriesFile(event.clipboardData)) refuse(event, TEXT_ONLY);
    };
    const onDragOver = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'none';
    };
    const onDrop = (event: DragEvent) => {
      const data = event.dataTransfer;
      // A picture dragged from another page can come as its address instead of a file.
      const isPicture = /<img\b/i.test(data?.getData('text/html') ?? '');
      if (textField(event.target)) {
        if (isPicture || data?.types.includes('Files')) refuse(event, TEXT_ONLY);
      } else if (isPicture || data?.types.includes('Files')) {
        refuse(event, "Files can't be dropped here.");
      }
    };
    document.addEventListener('paste', onPaste, true);
    document.addEventListener('dragover', onDragOver, true);
    document.addEventListener('drop', onDrop, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('paste', onPaste, true);
      document.removeEventListener('dragover', onDragOver, true);
      document.removeEventListener('drop', onDrop, true);
    };
  }, []);

  return (
    <div className="files-out" role="status">
      {notice && (
        <p>
          <Icon name="alert" /> {notice}
        </p>
      )}
    </div>
  );
}

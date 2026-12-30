import { useId, useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Icon } from './icons';
import './Sheet.css';

interface SheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** The buttons along the bottom. */
  actions?: ReactNode;
}

/** A still copy of a closed sheet slides out of view. The real one is already gone, so nothing in the copy can be used or read out. */
function slideAway(sheet: HTMLDialogElement, scrollTop: number) {
  // When one sheet makes way for another, only the new one moves.
  if (document.querySelector('dialog[open]') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const copy = document.createElement('div');
  if (!('showPopover' in copy)) return;
  copy.append(...[...sheet.childNodes].map((node) => node.cloneNode(true)));
  for (const part of copy.querySelectorAll('[id], [name], [for]')) for (const name of ['id', 'name', 'for']) part.removeAttribute(name);
  // A copied drawing starts empty.
  const drawings = sheet.querySelectorAll('canvas');
  copy.querySelectorAll('canvas').forEach((canvas, i) => drawings[i]!.width && canvas.getContext('2d')?.drawImage(drawings[i]!, 0, 0));
  copy.className = 'sheet sheet-leaving';
  copy.popover = 'manual';
  copy.inert = true;
  copy.ariaHidden = 'true';
  document.body.append(copy);
  copy.showPopover();
  copy.scrollTop = scrollTop;
  setTimeout(() => copy.remove(), 150);
}

/** Slides up on a phone, and is a centered dialog on a computer. The browser holds focus in it and gives it back. */
export function Sheet({ title, onClose, children, actions }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => {
      const { scrollTop } = element;
      element.close();
      // React takes the sheet out right after this. In development it also runs this with the sheet still there.
      queueMicrotask(() => {
        if (!element.isConnected) slideAway(element, scrollTop);
      });
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialog.current) onClose();
      }}
    >
      <div className="sheet-body">
        <header>
          <h2 id={id}>{title}</h2>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
            <Icon name="close" />
          </button>
        </header>
        {children}
        {actions && <div className="sheet-actions">{actions}</div>}
      </div>
    </dialog>
  );
}

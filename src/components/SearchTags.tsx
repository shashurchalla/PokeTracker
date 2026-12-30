import { useRef } from 'react';
import { suggest } from '../game/search';
import type { Tag } from '../game/search';
import './SearchTags.css';

/** Tags to narrow a search with, for anyone who'd rather pick than type. */
export function SearchTags<T>({ tags, value, onValue }: { tags: readonly Tag<T>[]; value: string; onValue: (value: string) => void }) {
  const group = useRef<HTMLDivElement>(null);
  const choices = suggest(value, tags);
  return (
    <div ref={group} className="search-tags" role="group" aria-label="Search by tag" tabIndex={-1} hidden={choices.length === 0}>
      {choices.map((c) => (
        <button
          key={c.typed}
          type="button"
          onClick={() => {
            onValue(c.typed);
            // The button that was pressed is about to go, so hold the keyboard's place.
            group.current?.focus();
          }}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from './Button';
import { Icon } from './icons';
import './HumanCheck.css';

interface Checker {
  render(box: HTMLElement, options: Record<string, unknown>): string | null | undefined;
  remove(id: string): void;
}
declare global {
  interface Window {
    turnstile?: Checker;
  }
}

const KEY: string | undefined = import.meta.env.VITE_TURNSTILE_SITE_KEY;
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let loading: Promise<Checker> | null = null;
/** Only loaded on the screens that need it. A failed try can be made again. */
function load(): Promise<Checker> {
  loading ??= new Promise<Checker>((resolve, reject) => {
    const script = document.createElement('script');
    const failed = () => {
      loading = null;
      script.remove();
      reject(new Error('The human check did not load.'));
    };
    const timer = setTimeout(failed, 15_000);
    script.src = SCRIPT;
    script.async = true;
    script.onerror = () => {
      clearTimeout(timer);
      failed();
    };
    script.onload = () => {
      clearTimeout(timer);
      if (window.turnstile) resolve(window.turnstile);
      else failed();
    };
    document.head.append(script);
  });
  return loading;
}

function Box({ onPass, onRetry }: { onPass: (pass: string | undefined) => void; onRetry: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let gone = false;
    let id: string | null | undefined;
    let checker: Checker | undefined;
    const fail = () => {
      if (gone) return true;
      onPass(undefined);
      setFailed(true);
      // Tells the checker it's handled, so it stays quiet about it.
      return true;
    };
    load().then((loaded) => {
      if (gone || !box.current) return;
      checker = loaded;
      id = loaded.render(box.current, {
        sitekey: KEY,
        language: 'en',
        theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
        size: box.current.clientWidth < 300 ? 'compact' : 'flexible',
        callback: (pass: string) => {
          if (gone) return;
          setFailed(false);
          onPass(pass);
        },
        'expired-callback': () => {
          if (!gone) onPass(undefined);
        },
        'error-callback': fail,
        'unsupported-callback': fail,
      });
    }).catch(fail);
    return () => {
      gone = true;
      if (id) checker?.remove(id);
    };
  }, [onPass]);

  return (
    <div className="human-check">
      <div ref={box} hidden={failed} />
      {failed && (
        <div className="warning" role="alert">
          <Icon name="alert" />
          <div>
            <p>The check that you're human didn't load. Check your connection, and turn off any ad blocker for this page.</p>
            <Button kind="outline" onClick={onRetry}>
              Try the check again
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** The "are you human" check. Each pass works once, so call `again` after using one. */
export function useHumanCheck() {
  const [round, setRound] = useState(0);
  const [pass, setPass] = useState<string>();
  const again = useCallback(() => {
    setPass(undefined);
    setRound((n) => n + 1);
  }, []);
  return {
    pass,
    /** False until the check is passed. The server decides in the end. */
    ready: !KEY || pass !== undefined,
    again,
    box: KEY ? <Box key={round} onPass={setPass} onRetry={again} /> : null,
  };
}

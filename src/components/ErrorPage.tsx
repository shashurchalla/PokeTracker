import { Component, useState } from 'react';
import type { ReactNode } from 'react';
import { account } from '../data/account';
import { hasServer } from '../data/store';
import { Button } from './Button';
import './ErrorPage.css';

/** Never says what went wrong inside the app. */
function ErrorPage({ error }: { error: unknown }) {
  const [report, setReport] = useState<'ready' | 'sending' | 'sent' | 'failed'>('ready');
  const send = () => {
    setReport('sending');
    account.report(error, location.pathname).then(
      () => setReport('sent'),
      () => setReport('failed'),
    );
  };
  return (
    <main className="oops" role="alert">
      <h1>Oops, something went wrong</h1>
      <p>{hasServer ? 'Your saved runs are safe.' : 'Your saved runs are still on this device.'}</p>
      <div className="button-row">
        <Button kind="outline" onClick={() => location.reload()}>
          Try again
        </Button>
        {/* A plain link, so the app starts over. */}
        <a className="button button-main" href="/">
          Your games
        </a>
      </div>
      {hasServer && report !== 'sent' && (
        <Button kind="quiet" disabled={report === 'sending'} onClick={send}>
          Send a report to the developer
        </Button>
      )}
      <p role="status">
        {report === 'sent' ? 'Report sent. Thank you.' : report === 'failed' ? "The report wasn't sent. Check your connection, then try again." : ''}
      </p>
    </main>
  );
}

/** Shows the error page instead of the app when anything unexpected happens, on screen or in the background. */
export class ErrorCatcher extends Component<{ children: ReactNode }, { failed: boolean; error: unknown }> {
  override state = { failed: false, error: null };
  static getDerivedStateFromError(error: unknown) {
    return { failed: true, error };
  }

  private readonly caught = (event: ErrorEvent | PromiseRejectionEvent) => {
    // Browsers also send harmless notices this way, with no error in them.
    if (event instanceof ErrorEvent && event.error == null) return;
    // Keeps the details out of the browser's console on the live site.
    if (import.meta.env.PROD) event.preventDefault();
    this.setState({ failed: true, error: event instanceof ErrorEvent ? event.error : event.reason });
  };
  private readonly moved = () => this.setState({ failed: false, error: null });

  override componentDidMount() {
    window.addEventListener('error', this.caught);
    window.addEventListener('unhandledrejection', this.caught);
    window.addEventListener('popstate', this.moved);
  }
  override componentWillUnmount() {
    window.removeEventListener('error', this.caught);
    window.removeEventListener('unhandledrejection', this.caught);
    window.removeEventListener('popstate', this.moved);
  }
  override render() {
    return this.state.failed ? <ErrorPage error={this.state.error} /> : this.props.children;
  }
}

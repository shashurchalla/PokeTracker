import { Component } from 'react';
import type { ReactNode } from 'react';
import { Button } from './Button';
import './ErrorPage.css';

/** Never says what went wrong inside the app. */
function ErrorPage() {
  return (
    <main className="oops" role="alert">
      <h1>Oops, something went wrong</h1>
      <p>Your saved runs are still on this device.</p>
      <div className="button-row">
        <Button kind="outline" onClick={() => location.reload()}>
          Try again
        </Button>
        {/* A plain link, so the app starts over. */}
        <a className="button button-main" href="/">
          Your games
        </a>
      </div>
    </main>
  );
}

/** Shows the error page instead of the app when anything unexpected happens, on screen or in the background. */
export class ErrorCatcher extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }

  private readonly caught = (event: ErrorEvent | PromiseRejectionEvent) => {
    // Browsers also send harmless notices this way, with no error in them.
    if (event instanceof ErrorEvent && event.error == null) return;
    // Keeps the details out of the browser's console on the live site.
    if (import.meta.env.PROD) event.preventDefault();
    this.setState({ failed: true });
  };
  private readonly moved = () => this.setState({ failed: false });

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
    return this.state.failed ? <ErrorPage /> : this.props.children;
  }
}

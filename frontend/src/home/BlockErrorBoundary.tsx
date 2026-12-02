import { Component, type ReactNode } from 'react';

/**
 * Catches render errors inside one homepage block (e.g. unexpected data shape),
 * so the rest of the page still renders. Fetch errors are handled inside each
 * block by React Query; this is the safety net for bugs.
 */
export class BlockErrorBoundary extends Component<{ title: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error(`Home block "${this.props.title}" crashed`, error);
  }

  render() {
    if (this.state.failed) {
      return (
        <section className="container home-block">
          <p className="error-box">“{this.props.title}” is unavailable right now.</p>
        </section>
      );
    }
    return this.props.children;
  }
}

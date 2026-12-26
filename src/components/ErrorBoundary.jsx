import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="container section" role="alert">
        <div className="card">
          <h1>Something went wrong</h1>
          <p className="muted">This page hit an unexpected error. Your saved data is untouched.</p>
          <pre style={{ whiteSpace: 'pre-wrap' }}>{String(this.state.error.message || this.state.error)}</pre>
          <button className="btn" onClick={() => { this.setState({ error: null }); }}>Try again</button>{' '}
          <a className="btn ghost" href="#/">Back to Home</a>
        </div>
      </div>
    );
  }
}

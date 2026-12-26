import { Component } from 'react';

// Without this, an error on one page leaves the whole panel blank
class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error('Page error:', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="glass" style={{ padding: '3rem', textAlign: 'center', borderRadius: '12px' }}>
        <h1 style={{ fontSize: '1.5rem' }}>Something went wrong on this page</h1>
        <button className="btn btn-primary" style={{ marginTop: '1.5rem' }} onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
}

export default ErrorBoundary;

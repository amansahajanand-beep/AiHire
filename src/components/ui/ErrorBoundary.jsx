import { Component } from 'react';

// Without this, one error while drawing a page removes the whole app and leaves a blank screen.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" data-app-error className="min-h-screen flex flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-lg font-semibold text-slate-900">Something went wrong on this page.</p>
        <p className="max-w-md text-ui text-slate-600 break-words">{String(this.state.error?.message || this.state.error)}</p>
        <button type="button" onClick={() => window.location.reload()} className="rounded-xl bg-indigo-600 px-4 py-2 text-ui font-semibold text-white hover:bg-indigo-700">
          Reload
        </button>
      </div>
    );
  }
}

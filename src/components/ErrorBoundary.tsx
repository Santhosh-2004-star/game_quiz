import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0C111D] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#151C2C] border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-xl font-semibold text-amber-400">Session Interrupted</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Your local progress is safely preserved. Reload the arena to resume playing.
            </p>
            <div className="text-xs font-mono text-slate-400 bg-[#0C111D] p-3 rounded-lg border border-slate-800 break-words max-h-32 overflow-y-auto">
              {this.state.message}
            </div>
            <button
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold rounded-lg transition-colors whitespace-nowrap"
            >
              Reload Arena
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
